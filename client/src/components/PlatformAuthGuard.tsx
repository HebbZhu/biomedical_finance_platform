import { ReactNode, useEffect } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  getStoredPlatformAccessToken,
  hasPlatformCapability,
  type AuthCapability,
} from "@/lib/auth";

interface PlatformAuthGuardProps {
  children: ReactNode;
  requiredCapability: AuthCapability;
}

export default function PlatformAuthGuard({
  children,
  requiredCapability,
}: PlatformAuthGuardProps) {
  const [, setLocation] = useLocation();
  const platformToken = getStoredPlatformAccessToken();

  useEffect(() => {
    if (!platformToken) {
      setLocation("/platform/login");
    }
  }, [platformToken, setLocation]);

  if (!platformToken) {
    return null;
  }

  if (!hasPlatformCapability(requiredCapability)) {
    return (
      <div className="p-6">
        <Card className="max-w-xl">
          <CardHeader>
            <CardTitle>Platform Capability Required</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p>Current platform account lacks capability: `{requiredCapability}`.</p>
            <p>Please switch to an account with the required platform permissions.</p>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setLocation("/platform/login")}>
                Switch Platform Account
              </Button>
              <Button onClick={() => setLocation("/app/chat")}>Back to User App</Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
}
