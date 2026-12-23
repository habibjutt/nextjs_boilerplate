import { auth } from "@/lib/auth";
import { appConfig } from "@/lib/config";
import { headers } from "next/headers";
import { isUserAdmin } from "@/lib/auth-utils";
import { ProfileForm } from "@/components/profile-form";
import { PasswordChangeForm } from "@/components/password-change-form";
import { TwoFactorSettings } from "@/components/two-factor-settings";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { PrivacySettings } from "@/components/privacy-settings";
import { NotificationSettings } from "@/components/notification-settings";
import { prisma } from "@/lib/prisma";

export const dynamic = 'force-dynamic';

export default async function ProfilePage() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  const isAdmin = await isUserAdmin(session?.user?.id);

  const userData = await prisma.user.findUnique({
    where: { id: session?.user?.id },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      image: true,
      emailVerified: true,
      marketingEmails: true,
    },
  });

  return (
    <div className="flex min-h-screen flex-col">
      <Header user={session?.user} isAdmin={isAdmin} />

      <div className="container max-w-4xl mx-auto flex-1 py-10 px-4">
        <div className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight">Profile Settings</h1>
          <p className="text-muted-foreground mt-2">
            Manage your account settings and preferences
          </p>
        </div>

        <Tabs defaultValue="profile" className="space-y-6">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="profile">Profile</TabsTrigger>
            <TabsTrigger value="security">Security</TabsTrigger>
            <TabsTrigger value="notifications">Notifications</TabsTrigger>
            <TabsTrigger value="privacy">Privacy</TabsTrigger>
          </TabsList>

          <TabsContent value="profile" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Profile Information</CardTitle>
                <CardDescription>
                  Update your profile details and personal information
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ProfileForm user={{
                  ...userData!,
                  phone: userData!.phone || "",
                }} />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="security" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Change Password</CardTitle>
                <CardDescription>
                  Update your password to keep your account secure
                </CardDescription>
              </CardHeader>
              <CardContent>
                <PasswordChangeForm />
              </CardContent>
            </Card>
            {appConfig.features.twoFactor && (
              <TwoFactorSettings />
            )}
          </TabsContent>

          <TabsContent value="notifications" className="space-y-6">
            <NotificationSettings marketingEmails={userData!.marketingEmails} />
          </TabsContent>

          <TabsContent value="privacy" className="space-y-6">
            <PrivacySettings userId={session!.user.id} />
          </TabsContent>
        </Tabs>
      </div>

      <Footer />
    </div>
  );
}
