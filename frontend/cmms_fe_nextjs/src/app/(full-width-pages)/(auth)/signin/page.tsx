import SignInForm from "@/components/auth/SignInForm";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "CMMS Sign In",
};

export default function SignIn() {
  return <SignInForm />;
}
