import { Button } from "@/components/ui/button";
import { signOut } from "@/modules/identity/actions";

export function SignOutButton() {
  return (
    <form action={signOut}>
      <Button type="submit" variant="outline" size="sm" className="max-md:h-11">
        Sign out
      </Button>
    </form>
  );
}
