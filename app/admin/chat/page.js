import { isAdmin } from '@/lib/auth';
import { redirect } from 'next/navigation';
import NativeChat from '@/components/NativeChat';
export const dynamic='force-dynamic';
export default async function Page(){if(!await isAdmin())redirect('/admin/login');return <NativeChat admin/>;}
