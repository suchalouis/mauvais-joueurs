import { AuthPage } from "../auth-page";

export default function SignUpPage({ searchParams }: PageProps<"/auth/sign-up">) {
  return <AuthPage mode="sign-up" searchParams={searchParams} />;
}
