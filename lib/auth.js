import { readSession } from './session';
export async function isAdmin() { return !!(await readSession('admin')); }
