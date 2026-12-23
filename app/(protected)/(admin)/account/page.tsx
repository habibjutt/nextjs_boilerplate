import { auth } from "@/lib/auth";
import { appConfig } from "@/lib/config";
import { isFeatureOn } from "@/lib/features";
import { headers } from "next/headers";
import { ProfileForm } from "@/components/profile-form";
import { PasswordChangeForm } from "@/components/password-change-form";
import { TwoFactorSettings } from "@/components/two-factor-settings";
import { ApiKeyManager } from "@/components/api-keys-manager";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PrivacySettings } from "@/components/privacy-settings";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default async function AccountPage() {
  const apiKeysOn = await isFeatureOn("apiKeys");
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  return (
    <div className="flex flex-1 flex-col">
      <div className="@container/main flex flex-1 flex-col gap-2">
        <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6 px-4 lg:px-6">
          <div className="mb-2">
            <h1 className="text-3xl font-bold tracking-tight">Account Settings</h1>
            <p className="text-muted-foreground mt-2">
              Manage your account settings and preferences
            </p>
          </div>

          <Tabs defaultValue="profile" className="space-y-6">
            <TabsList className={`grid w-full max-w-xl ${apiKeysOn ? "grid-cols-4" : "grid-cols-3"}`}>
              <TabsTrigger value="profile">Profile</TabsTrigger>
              <TabsTrigger value="security">Security</TabsTrigger>
              {apiKeysOn && <TabsTrigger value="api-keys">API Keys</TabsTrigger>}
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
                  <ProfileForm user={session?.user!} />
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

            {apiKeysOn && (
              <TabsContent value="api-keys" className="space-y-6">
                <ApiKeyManager />
              </TabsContent>
            )}

            <TabsContent value="privacy" className="space-y-6">
              <PrivacySettings userId={session!.user.id} />
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}
