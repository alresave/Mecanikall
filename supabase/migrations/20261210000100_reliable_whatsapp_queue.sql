-- Durable inbox and per-conversation state. Only the service role can access these tables.
create table public.whatsapp_inbox (
  wa_message_id text primary key,
  phone_number_id text not null,
  contact_id text not null,
  content text not null check (char_length(content) between 1 and 2000),
  status text not null default 'queued' check (status in ('queued', 'processing', 'sending', 'sent', 'uncertain', 'failed')),
  attempts integer not null default 0,
  available_at timestamptz not null default now(),
  lease_until timestamptz,
  claim_token uuid,
  last_error text,
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default now()
);
-- Preserve deduplication across deployment. Incomplete legacy replies require review;
-- never automatically resend a message whose delivery is unknown.
insert into public.whatsapp_inbox (wa_message_id, phone_number_id, contact_id, content, status, created_at, updated_at, last_error)
select m.wa_message_id, m.phone_number_id, m.contact_id, m.content,
  case when r.delivery_status = 'sent' then 'sent' else 'uncertain' end,
  m.created_at, now(), case when r.delivery_status = 'sent' then null else 'Legacy delivery requires review' end
from public.whatsapp_messages m
left join public.whatsapp_messages r on r.in_reply_to_wa_message_id = m.wa_message_id
where m.role = 'user' and m.wa_message_id is not null
on conflict (wa_message_id) do nothing;
create index whatsapp_inbox_queue_idx on public.whatsapp_inbox (status, available_at, created_at);
create index whatsapp_inbox_session_idx on public.whatsapp_inbox (phone_number_id, contact_id, created_at, wa_message_id);
alter table public.whatsapp_inbox enable row level security;

create table public.whatsapp_conversation_state (
  phone_number_id text not null,
  contact_id text not null,
  vehicle text,
  powertrain text,
  symptom text,
  mobility text,
  updated_at timestamptz not null default now(),
  primary key (phone_number_id, contact_id)
);
alter table public.whatsapp_conversation_state enable row level security;

-- An expired pre-send lease is safe to retry. An expired send lease is ambiguous:
-- Meta may have accepted it, so block the conversation for manual reconciliation.
create function public.claim_whatsapp_message() returns setof public.whatsapp_inbox
language plpgsql security definer set search_path = public as $$
declare candidate public.whatsapp_inbox%rowtype;
begin
  update whatsapp_inbox set status = 'uncertain', last_error = 'Send outcome unknown after worker lease expired', updated_at = now()
    where status = 'sending' and lease_until < now();
  update whatsapp_inbox set status = 'queued', claim_token = null, lease_until = null, updated_at = now()
    where status = 'processing' and lease_until < now();
  for candidate in
    select * from whatsapp_inbox i where i.status = 'queued' and i.available_at <= now()
      and not exists (select 1 from whatsapp_inbox earlier
        where earlier.phone_number_id = i.phone_number_id and earlier.contact_id = i.contact_id
          and (earlier.created_at, earlier.wa_message_id) < (i.created_at, i.wa_message_id)
          and earlier.status not in ('sent', 'failed'))
    order by i.created_at, i.wa_message_id for update skip locked limit 50
  loop
    if pg_try_advisory_xact_lock(hashtextextended(candidate.phone_number_id || ':' || candidate.contact_id, 0)) then
      return query update whatsapp_inbox set status = 'processing', attempts = attempts + 1,
        claim_token = gen_random_uuid(), lease_until = now() + interval '5 minutes', updated_at = now()
        where wa_message_id = candidate.wa_message_id and status = 'queued' returning *;
      return;
    end if;
  end loop;
end $$;
revoke all on function public.claim_whatsapp_message() from public, anon, authenticated;
grant execute on function public.claim_whatsapp_message() to service_role;

-- Configurable retention; call from a protected scheduled job with a policy chosen by the operator.
create function public.purge_whatsapp_history(retention_days integer) returns integer
language plpgsql security definer set search_path = public as $$
declare removed integer;
begin
  if retention_days < 1 then raise exception 'retention_days must be at least 1'; end if;
  delete from whatsapp_messages where created_at < now() - make_interval(days => retention_days);
  get diagnostics removed = row_count;
  delete from whatsapp_inbox where status in ('sent', 'failed') and updated_at < now() - make_interval(days => retention_days);
  delete from whatsapp_conversation_state where updated_at < now() - make_interval(days => retention_days)
    and not exists (select 1 from whatsapp_inbox i where i.phone_number_id = whatsapp_conversation_state.phone_number_id and i.contact_id = whatsapp_conversation_state.contact_id and i.status not in ('sent', 'failed'));
  return removed;
end $$;
revoke all on function public.purge_whatsapp_history(integer) from public, anon, authenticated;
grant execute on function public.purge_whatsapp_history(integer) to service_role;

alter table public.whatsapp_inbox add column response_state jsonb;
create function public.prepare_whatsapp_send(message_id text, token uuid, reply text, state jsonb) returns boolean
language plpgsql security definer set search_path = public as $$
declare item whatsapp_inbox%rowtype;
begin
  select * into item from whatsapp_inbox where wa_message_id = message_id and status = 'processing' and claim_token = token and lease_until > now() for update;
  if not found then return false; end if;
  insert into whatsapp_messages (phone_number_id, contact_id, role, in_reply_to_wa_message_id, delivery_status, content)
    values (item.phone_number_id, item.contact_id, 'assistant', item.wa_message_id, 'pending', reply)
    on conflict (in_reply_to_wa_message_id) do update set content = excluded.content, delivery_status = 'pending';
  update whatsapp_inbox set status = 'sending', response_state = state, lease_until = now() + interval '5 minutes', updated_at = now() where wa_message_id = message_id;
  return true;
end $$;
create function public.complete_whatsapp_send(message_id text, token uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare item whatsapp_inbox%rowtype;
begin
  select * into item from whatsapp_inbox where wa_message_id = message_id and status = 'sending' and claim_token = token for update;
  if not found then return false; end if;
  update whatsapp_messages set delivery_status = 'sent' where in_reply_to_wa_message_id = message_id;
  insert into whatsapp_conversation_state (phone_number_id, contact_id, vehicle, powertrain, symptom, mobility, updated_at)
    values (item.phone_number_id, item.contact_id, item.response_state->>'vehicle', item.response_state->>'powertrain', item.response_state->>'symptom', item.response_state->>'mobility', now())
    on conflict (phone_number_id, contact_id) do update set vehicle=excluded.vehicle, powertrain=excluded.powertrain, symptom=excluded.symptom, mobility=excluded.mobility, updated_at=now();
  update whatsapp_inbox set status = 'sent', claim_token = null, lease_until = null, updated_at = now() where wa_message_id = message_id;
  return true;
end $$;
revoke all on function public.prepare_whatsapp_send(text, uuid, text, jsonb) from public, anon, authenticated;
revoke all on function public.complete_whatsapp_send(text, uuid) from public, anon, authenticated;
grant execute on function public.prepare_whatsapp_send(text, uuid, text, jsonb) to service_role;
grant execute on function public.complete_whatsapp_send(text, uuid) to service_role;
