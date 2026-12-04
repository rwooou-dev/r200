import { getDict } from "@/lib/i18n";
import { AuthCard } from "../AuthCard";
import { ResetForm } from "../forms";

export const metadata = { title: "كلمة مرور جديدة" };

export default async function ResetPage() {
  const { t } = await getDict();
  return (
    <AuthCard title={t.auth.newPassword} back="/admin/reset">
      <ResetForm l={t.auth} />
    </AuthCard>
  );
}
