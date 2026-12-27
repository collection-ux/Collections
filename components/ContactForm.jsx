'use client';
import Form from './Form';
// Opens the visitor's own email app. It does not use the EmailJS quota needed for security codes.
export default function ContactForm({ to }) {
  return <Form fields={[['name', 'Your name'], ['subject', 'Subject'], ['message', 'Message']]} submit="Write email" onValid={(v) => {
    location.href = `mailto:${to}?subject=${encodeURIComponent(v.subject)}&body=${encodeURIComponent(`${v.message}\n\nFrom: ${v.name}`)}`;
    return `Your email app should open. If it does not, email ${to}.`;
  }} />;
}
