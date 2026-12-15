-- Historial mínimo para conservar contexto por remitente de WhatsApp.
-- No almacenes adjuntos ni datos de pago en esta tabla.
create table if not exists public.whatsapp_messages (
  id uuid primary key default gen_random_uuid(),
  wa_message_id text unique,
  phone_number_id text not null,
  contact_id text not null,
  role text not null check (role in ('user', 'assistant')),
  in_reply_to_wa_message_id text unique,
  delivery_status text check (delivery_status in ('pending', 'sent')),
  content text not null check (char_length(content) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists whatsapp_messages_session_idx
  on public.whatsapp_messages (phone_number_id, contact_id, created_at desc);

alter table public.whatsapp_messages enable row level security;

-- El acceso de la Edge Function se realiza con service_role; ningún cliente anónimo accede al historial.
