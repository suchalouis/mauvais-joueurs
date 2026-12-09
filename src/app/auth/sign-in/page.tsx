import { AuthPage } from "../auth-page";

export default function SignInPage({ searchParams }: PageProps<"/auth/sign-in">) {
  return <AuthPage mode="sign-in" searchParams={searchParams} />;
}
