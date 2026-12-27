import Auth from '../../components/Auth';
export default async function Page({ searchParams }) {
  const { email } = await searchParams;
  return <Auth mode="verify" address={typeof email === 'string' ? email : ''} />;
}
