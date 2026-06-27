import { withAuth } from "next-auth/middleware";
import { NextRequest } from "next/server";

const authMiddleware = withAuth({
  pages: {
    signIn: "/auth/signin",
  },
  secret: process.env.NEXTAUTH_SECRET,
});

export function proxy(request: NextRequest, event: any) {
  return authMiddleware(request as any, event);
}

export const config = {
  matcher: [
    // Protect main dashboard view, allow login/register APIs and assets
    "/((?!api/auth|auth/signin|auth/signup|_next/static|_next/image|favicon.ico).*)",
  ],
};
