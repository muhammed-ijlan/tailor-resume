import SignInScreen from "@/components/SignInScreen";
import SiteHeader from "@/components/SiteHeader";
import TailorApp from "@/components/TailorApp";
import { getSession } from "@/lib/dal";
import { getOrCreateBaseResume, listVersions } from "@/lib/db/resume.server";

export default async function Page() {
  const session = await getSession();

  if (!session?.user) {
    return <SignInScreen />;
  }

  const { user } = session;
  // Both scoped to this session's user id — fetched here, server-side, so the
  // client never has to (and can't) ask for anyone else's data.
  const [resume, versions] = await Promise.all([
    getOrCreateBaseResume(user.id, user.name, user.email),
    listVersions(user.id),
  ]);

  return (
    <>
      <SiteHeader user={user} />
      <TailorApp initialResume={resume} initialVersions={versions} />
    </>
  );
}
