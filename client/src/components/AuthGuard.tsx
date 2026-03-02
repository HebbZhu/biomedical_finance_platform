import { ReactNode } from "react";
import { useLocation } from "wouter";
import { useEffect } from "react";

interface AuthGuardProps {
  children: ReactNode;
}

export default function AuthGuard({ children }: AuthGuardProps) {
  const [location, setLocation] = useLocation();

  useEffect(() => {
    const token = localStorage.getItem("accessToken");
    
    if (!token) {
      setLocation("/login");
    }
  }, [setLocation]);

  const token = localStorage.getItem("accessToken");

  if (!token) {
    return null;
  }

  return <>{children}</>;
}
