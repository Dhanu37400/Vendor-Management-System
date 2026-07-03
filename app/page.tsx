import Link from "next/link";
import { Button } from "@/components/ui/button";
import { H1, Body, Byline } from "@/components/ui/typography";

export default function Home() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-kotak-white">
      <main className="flex flex-col items-center justify-center gap-8 text-center">
        <div className="space-y-4">
          <H1>Vendor Management System</H1>
          <Body className="max-w-md">
            Streamline your vendor operations with our comprehensive management platform
          </Body>
          <Byline>Faidey ka insurance</Byline>
        </div>
        <div className="flex gap-4">
          <Button asChild>
            <Link href="/login">Login</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/register">Register</Link>
          </Button>
        </div>
      </main>
    </div>
  );
}
