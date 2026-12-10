import { deleteUserAction, setUserRoleAction, toggleUserActiveAction } from '@/actions/admin';
import { ConfirmButton } from '@/components/ConfirmButton';
import { MoreVerticalIcon } from '@/components/icons';

export function UserActionsMenu({ userId, name, email, role, isActive }: {
  userId: number;
  name: string;
  email: string;
  role: string;
  isActive: boolean;
}) {
  return (
    <details className="relative inline-block text-left">
      <summary
        aria-label={`Actions for ${name}`}
        className="flex h-9 w-9 cursor-pointer list-none items-center justify-center rounded-lg border border-line bg-white text-brand transition-colors hover:bg-surface [&::-webkit-details-marker]:hidden"
      >
        <MoreVerticalIcon className="h-5 w-5" />
      </summary>
      <div className="absolute right-0 z-30 mt-1 min-w-56 rounded-lg border border-line bg-white p-1 shadow-xl">
        <form action={toggleUserActiveAction}>
          <input type="hidden" name="id" value={userId} />
          <ConfirmButton
            message={isActive ? 'Disable this account and sign the user out?' : 'Re-enable this account?'}
            className="w-full rounded-md px-3 py-2 text-left text-sm text-brand hover:bg-surface"
          >
            {isActive ? 'Disable' : 'Enable'}
          </ConfirmButton>
        </form>
        <form action={setUserRoleAction}>
          <input type="hidden" name="id" value={userId} />
          <input type="hidden" name="role" value={role === 'admin' ? 'user' : 'admin'} />
          <ConfirmButton
            message={role === 'admin' ? 'Remove admin rights from this user?' : 'Give this user FULL admin access?'}
            className="w-full rounded-md px-3 py-2 text-left text-sm text-brand hover:bg-surface"
          >
            {role === 'admin' ? 'Make customer' : 'Make admin'}
          </ConfirmButton>
        </form>
        <form action={deleteUserAction}>
          <input type="hidden" name="id" value={userId} />
          <ConfirmButton
            message={`Permanently delete ${name} (${email}) and all orders associated with this account, including guest checkouts? This cannot be undone.`}
            className="w-full rounded-md px-3 py-2 text-left text-sm text-red-700 hover:bg-red-50"
          >
            Delete user and orders
          </ConfirmButton>
        </form>
      </div>
    </details>
  );
}
