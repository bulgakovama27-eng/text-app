import { AuthCard } from "@/components/auth/AuthCard";
import { Editor } from "@/components/Editor";
import { currentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await currentUser();

  return (
    <main id="main" className="shell page">
      {user ? <Editor /> : <AuthCard />}
    </main>
  );
}
