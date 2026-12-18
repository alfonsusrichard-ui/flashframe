import ResetForm from '@/components/ResetForm';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Atur Ulang Password – AlfonStore' };
export default function Page({ searchParams }) { return <ResetForm token={String(searchParams?.token || '')} />; }
