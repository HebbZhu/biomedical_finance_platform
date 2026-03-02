import { ReactNode } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getStoredUserRole, type UserRole } from "@/lib/auth";

interface RoleGuardProps {
  children: ReactNode;
  requiredRole: UserRole;
}

export default function RoleGuard({ children, requiredRole }: RoleGuardProps) {
  const [, setLocation] = useLocation();
  const role = getStoredUserRole();

  if (role !== requiredRole) {
    return (
      <div className="p-6">
        <Card className="max-w-xl">
          <CardHeader>
            <CardTitle>Admin Access Required</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p>
              This page belongs to platform operations and is not available in
              the user workspace.
            </p>
            <p>Please sign in with an admin account to continue.</p>
            <Button onClick={() => setLocation("/app/chat")}>Back to User App</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
}
