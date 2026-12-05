import "server-only";
import { cookies } from "next/headers";

export type Lang = "ar" | "en";

const ar = {
  brand: "ساحل البحر الأحمر",
  brandSub: "للمقاولات العامة",
  panel: "لوحة الإدارة",
  nav: { dashboard: "الرئيسية", requests: "الطلبات", clients: "العملاء", contracts: "العقود", team: "الموظفون", company: "بيانات الشركة", activity: "سجل العمليات", site: "الموقع", logout: "تسجيل الخروج" },
  langSwitch: "English",
  common: {
    save: "حفظ", cancel: "إلغاء", edit: "تعديل", delete: "حذف", add: "إضافة", search: "بحث", back: "رجوع",
    all: "الكل", none: "—", yes: "نعم", no: "لا", actions: "إجراءات", details: "التفاصيل", optional: "اختياري",
    saved: "تم الحفظ", deleted: "تم الحذف", confirmDelete: "تأكيد الحذف نهائياً؟", noResults: "لا توجد نتائج",
    prev: "السابق", next: "التالي", page: "صفحة", created: "تاريخ الإنشاء", updated: "آخر تحديث", by: "بواسطة",
    exportCsv: "تصدير CSV", required: "مطلوب",
  },
  auth: {
    title: "دخول الموظفين", email: "البريد الإلكتروني", password: "كلمة المرور", login: "دخول",
    forgot: "نسيت كلمة المرور؟", signupLink: "موظف جديد مدعو؟ أنشئ حسابك", signupTitle: "إنشاء حساب موظف",
    fullName: "الاسم الكامل", signup: "إنشاء الحساب", haveAccount: "لديك حساب؟ سجّل الدخول",
    signupDone: "تم إنشاء الحساب. افتح بريدك لتأكيده ثم سجّل الدخول. لن تتمكن من الوصول إلا إذا كان المدير قد أرسل لك دعوة.",
    forgotTitle: "استعادة كلمة المرور", sendReset: "إرسال رابط الاستعادة",
    resetSent: "إن كان البريد مسجلاً فستصلك رسالة برابط لتعيين كلمة مرور جديدة.",
    newPassword: "كلمة المرور الجديدة", setPassword: "حفظ كلمة المرور", passwordUpdated: "تم تحديث كلمة المرور.",
    invalid: "البريد أو كلمة المرور غير صحيحة", weak: "كلمة المرور يجب ألا تقل عن 10 أحرف",
    tooMany: "محاولات كثيرة. حاول بعد قليل.", unconfirmed: "يرجى تأكيد بريدك الإلكتروني أولاً.",
    pendingTitle: "حسابك بانتظار التفعيل",
    pendingBody: "تم تسجيل دخولك، لكن حسابك غير مرتبط بالشركة أو غير مفعّل. اطلب من مدير النظام إرسال دعوة لبريدك أو تفعيل حسابك.",
    notConfigured: "لوحة الإدارة غير مهيأة بعد (لم تُربط قاعدة البيانات).",
  },
  dash: {
    title: "نظرة عامة", newRequests: "طلبات جديدة", openRequests: "طلبات قيد المتابعة", monthRequests: "طلبات هذا الشهر",
    clients: "إجمالي العملاء", byStatus: "الطلبات حسب الحالة", byService: "حسب الخدمة", byCity: "حسب المدينة",
    bySource: "حسب المصدر", latest: "أحدث الطلبات الجديدة", viewAll: "عرض كل الطلبات", empty: "لا توجد طلبات جديدة 👌",
  },
  status: { new: "جديد", contacted: "تم التواصل", site_visit: "معاينة", quoted: "عرض سعر", contracted: "تم التعاقد", lost: "لم يتم" },
  service: { demolition: "الهدم", excavation: "الحفر", structural: "إنشاءات العظم", finishing: "التشطيبات النهائية", other: "أخرى" },
  source: { website: "الموقع", whatsapp: "واتساب", phone: "اتصال", walk_in: "زيارة", referral: "توصية", other: "أخرى" },
  clientType: { individual: "فرد", company: "شركة" },
  role: { admin: "مدير", staff: "موظف" },
  client: {
    title: "العملاء", new: "عميل جديد", no: "رقم العميل", type: "النوع", name: "الاسم", contactPerson: "الشخص المسؤول",
    phone: "الجوال", email: "البريد", city: "المدينة", vat: "الرقم الضريبي", cr: "السجل التجاري",
    address: "العنوان الوطني", building: "رقم المبنى", street: "الشارع", district: "الحي", postal: "الرمز البريدي",
    additional: "الرقم الإضافي", notes: "ملاحظات", requests: "طلبات العميل", searchPh: "ابحث بالاسم أو الجوال أو رقم العميل",
    taxSection: "البيانات الضريبية (للعقود والفواتير لاحقاً)", hasRequests: "لا يمكن حذف عميل لديه طلبات. احذف طلباته أولاً.",
    duplicatePhone: "يوجد عميل مسجّل بنفس رقم الجوال", newRequest: "طلب جديد لهذا العميل",
  },
  req: {
    title: "الطلبات", new: "طلب جديد", no: "رقم الطلب", client: "العميل", service: "الخدمة", city: "المدينة", phone: "الجوال",
    status: "الحالة", source: "المصدر", description: "الوصف", location: "موقع المشروع", preferredDate: "التاريخ المفضل للمعاينة",
    assigned: "المسؤول", unassigned: "غير مسند", searchPh: "ابحث برقم الطلب أو الجوال", changeStatus: "تغيير الحالة",
    notes: "الملاحظات", addNote: "إضافة ملاحظة", notePh: "اكتب ملاحظة عن الاتصال أو المعاينة…",
    attachments: "المرفقات", upload: "رفع ملف", uploading: "جارٍ الرفع…", uploadHint: "PDF أو صور أو Word/Excel — حتى 10MB",
    history: "سجل التغييرات", clientName: "اسم العميل", existingClient: "سيُربط الطلب بالعميل المسجّل بهذا الرقم إن وُجد.",
    statusChanged: "تغيّرت الحالة", fileTooBig: "حجم الملف أكبر من 10MB", fileType: "نوع الملف غير مسموح",
    download: "تنزيل", filters: "تصفية",
  },
  contract: {
    title: "العقود", one: "العقد", no: "رقم العقد", create: "إنشاء عقد", createHelp: "يُنشأ العقد فوراً من بيانات الطلب والعميل كمسودة يمكنك تعديلها ثم إصدارها وطباعتها.",
    status: "حالة العقد", contractTitle: "عنوان العقد", scope: "نطاق الأعمال", location: "موقع المشروع", city: "المدينة",
    startDate: "تاريخ البدء", duration: "مدة التنفيذ (يوم)", value: "قيمة العقد (ريال)", valueHint: "اختياري — للعرض في العقد فقط، لا تُصدر أي فاتورة",
    payment: "طريقة الدفع", terms: "بنود العقد", termsHint: "البنود العامة للعقد. تُقفل بعد الإصدار.",
    issue: "إصدار العقد", issueConfirm: "بعد الإصدار لا يمكن تعديل العقد. متابعة؟", print: "طباعة / حفظ PDF",
    markSigned: "تم التوقيع", signedConfirm: "تأكيد أن العميل وقّع العقد؟ ارفع النسخة الموقّعة في مرفقات الطلب.",
    cancel: "إلغاء العقد", cancelConfirm: "إلغاء العقد نهائياً؟", issuedAt: "تاريخ الإصدار", signedAt: "تاريخ التوقيع",
    locked: "هذا العقد صادر ولا يمكن تعديل بنوده. لإجراء تغيير: ألغِ العقد وأنشئ عقداً جديداً.",
    signedHint: "بعد توقيع العميل على النسخة المطبوعة، صوّرها وارفعها في «المرفقات» داخل صفحة الطلب ثم اضغط «تم التوقيع».",
    draftNote: "مسودة — البنود الافتراضية قالب مبدئي يحتاج مراجعة مستشار قانوني قبل الاعتماد.",
    forRequest: "الطلب", empty: "لا توجد عقود بعد. افتح طلباً واضغط «إنشاء عقد».", issued: "تم إصدار العقد", signed: "تم تسجيل التوقيع", cancelled: "تم إلغاء العقد",
    companyTemplate: "قالب بنود العقود", companyTemplateHelp: "يُستخدم في كل عقد جديد. اتركه فارغاً لاستخدام القالب المبدئي المرفق بالمنصة.",
    st: { draft: "مسودة", issued: "صادر", signed: "موقّع", cancelled: "ملغى" },
  },
  notify: {
    title: "الإشعارات", whatsapp: "إرسال تحديث واتساب", whatsappHint: "يفتح واتساب برسالة جاهزة بحالة الطلب — راجعها ثم اضغط إرسال.",
    emailOn: "يُرسل بريد تلقائي للعميل عند تغيير الحالة (إن كان له بريد).", emailOff: "البريد التلقائي غير مفعّل بعد (لم تُضف إعدادات البريد في Vercel).",
    noEmail: "لا يوجد بريد للعميل — استخدم واتساب.", sent: "أُرسل", failed: "فشل", skipped: "لم يُرسل", opened: "فُتح واتساب",
    email: "بريد", wa: "واتساب", none: "لا توجد إشعارات بعد.",
  },
  team: {
    title: "الموظفون", invite: "دعوة موظف", invites: "دعوات بانتظار إنشاء الحساب", name: "الاسم", email: "البريد",
    role: "الصلاحية", active: "مفعّل", activate: "تفعيل", deactivate: "تعطيل", makeAdmin: "ترقية إلى مدير",
    makeStaff: "تحويل إلى موظف", revoke: "إلغاء الدعوة", you: "أنت",
    inviteHelp: "أضف بريد الموظف وصلاحيته، ثم اطلب منه إنشاء حسابه من صفحة «موظف جديد مدعو» بنفس البريد، فيُفعَّل تلقائياً.",
    lastAdmin: "يجب أن يبقى مدير نشط واحد على الأقل", self: "لا يمكنك تغيير صلاحيتك بنفسك",
  },
  company: {
    title: "بيانات الشركة", help: "تُستخدم لاحقاً في عروض الأسعار والعقود والفواتير الضريبية. لا تُصدر أي فاتورة في هذه المرحلة.",
    legalAr: "الاسم القانوني (عربي)", legalEn: "الاسم القانوني (إنجليزي)", cr: "السجل التجاري", vat: "الرقم الضريبي (15 رقماً)",
    phone: "الهاتف", email: "البريد", website: "الموقع", bank: "البنك", iban: "الآيبان",
  },
  activity: { title: "سجل العمليات", when: "الوقت", who: "المستخدم", action: "العملية", entity: "العنصر", insert: "إضافة", update: "تعديل", delete: "حذف",
    entities: { clients: "عميل", requests: "طلب", request_notes: "ملاحظة", attachments: "مرفق", profiles: "موظف", staff_invitations: "دعوة", organizations: "بيانات الشركة", contracts: "عقد", notifications: "إشعار" } as Record<string, string> },
  errors: {
    generic: "حدث خطأ غير متوقع. حاول مرة أخرى.", forbidden: "ليست لديك صلاحية لهذا الإجراء.", notFound: "العنصر غير موجود.",
    validation: "تحقق من البيانات المدخلة.", vat: "الرقم الضريبي يجب أن يكون 15 رقماً يبدأ وينتهي بـ 3",
    cr: "السجل التجاري 10 أرقام", phone: "رقم الجوال غير صحيح", email: "البريد غير صحيح", iban: "الآيبان يبدأ بـ SA ويتبعه 22 رقماً",
    postal: "الرمز البريدي 5 أرقام", building: "رقم المبنى 4 أرقام", additional: "الرقم الإضافي 4 أرقام",
  },
};

type Dict = typeof ar;

const en: Dict = {
  brand: "Sahel Red Sea",
  brandSub: "General Contracting",
  panel: "Admin Panel",
  nav: { dashboard: "Dashboard", requests: "Requests", clients: "Clients", contracts: "Contracts", team: "Team", company: "Company", activity: "Activity log", site: "Website", logout: "Sign out" },
  langSwitch: "العربية",
  common: {
    save: "Save", cancel: "Cancel", edit: "Edit", delete: "Delete", add: "Add", search: "Search", back: "Back",
    all: "All", none: "—", yes: "Yes", no: "No", actions: "Actions", details: "Details", optional: "optional",
    saved: "Saved", deleted: "Deleted", confirmDelete: "Delete permanently?", noResults: "No results",
    prev: "Previous", next: "Next", page: "Page", created: "Created", updated: "Updated", by: "by",
    exportCsv: "Export CSV", required: "Required",
  },
  auth: {
    title: "Staff sign in", email: "Email", password: "Password", login: "Sign in",
    forgot: "Forgot password?", signupLink: "Invited employee? Create your account", signupTitle: "Create staff account",
    fullName: "Full name", signup: "Create account", haveAccount: "Have an account? Sign in",
    signupDone: "Account created. Confirm your email, then sign in. You only get access if an admin has invited you.",
    forgotTitle: "Reset password", sendReset: "Send reset link",
    resetSent: "If the email is registered, you will receive a link to set a new password.",
    newPassword: "New password", setPassword: "Save password", passwordUpdated: "Password updated.",
    invalid: "Incorrect email or password", weak: "Password must be at least 10 characters",
    tooMany: "Too many attempts. Try again shortly.", unconfirmed: "Please confirm your email first.",
    pendingTitle: "Your account is awaiting activation",
    pendingBody: "You are signed in, but your account is not linked to the company or is inactive. Ask an administrator to invite your email or activate your account.",
    notConfigured: "The admin panel is not configured yet (database not connected).",
  },
  dash: {
    title: "Overview", newRequests: "New requests", openRequests: "Open requests", monthRequests: "This month",
    clients: "Total clients", byStatus: "Requests by status", byService: "By service", byCity: "By city",
    bySource: "By source", latest: "Latest new requests", viewAll: "View all requests", empty: "No new requests 👌",
  },
  status: { new: "New", contacted: "Contacted", site_visit: "Site visit", quoted: "Quoted", contracted: "Contracted", lost: "Lost" },
  service: { demolition: "Demolition", excavation: "Excavation", structural: "Structural works", finishing: "Final finishing", other: "Other" },
  source: { website: "Website", whatsapp: "WhatsApp", phone: "Phone call", walk_in: "Walk-in", referral: "Referral", other: "Other" },
  clientType: { individual: "Individual", company: "Company" },
  role: { admin: "Admin", staff: "Staff" },
  client: {
    title: "Clients", new: "New client", no: "Client no.", type: "Type", name: "Name", contactPerson: "Contact person",
    phone: "Mobile", email: "Email", city: "City", vat: "VAT number", cr: "Commercial reg.",
    address: "National address", building: "Building no.", street: "Street", district: "District", postal: "Postal code",
    additional: "Additional no.", notes: "Notes", requests: "Client requests", searchPh: "Search by name, mobile or client no.",
    taxSection: "Tax details (for contracts and invoices later)", hasRequests: "A client with requests cannot be deleted. Delete the requests first.",
    duplicatePhone: "A client with this mobile number already exists", newRequest: "New request for this client",
  },
  req: {
    title: "Requests", new: "New request", no: "Request no.", client: "Client", service: "Service", city: "City", phone: "Mobile",
    status: "Status", source: "Source", description: "Description", location: "Project location", preferredDate: "Preferred visit date",
    assigned: "Assigned to", unassigned: "Unassigned", searchPh: "Search by request no. or mobile", changeStatus: "Change status",
    notes: "Notes", addNote: "Add note", notePh: "Write a note about the call or visit…",
    attachments: "Attachments", upload: "Upload file", uploading: "Uploading…", uploadHint: "PDF, images or Word/Excel — up to 10MB",
    history: "Change history", clientName: "Client name", existingClient: "The request is linked to the existing client with this number, if any.",
    statusChanged: "Status changed", fileTooBig: "File is larger than 10MB", fileType: "File type not allowed",
    download: "Download", filters: "Filter",
  },
  contract: {
    title: "Contracts", one: "Contract", no: "Contract no.", create: "Create contract", createHelp: "The contract is created instantly from the request and client data as a draft you can edit, issue and print.",
    status: "Contract status", contractTitle: "Contract title", scope: "Scope of work", location: "Project location", city: "City",
    startDate: "Start date", duration: "Duration (days)", value: "Contract value (SAR)", valueHint: "Optional — shown in the contract only, no invoice is issued",
    payment: "Payment terms", terms: "Contract terms", termsHint: "General terms. Locked after issue.",
    issue: "Issue contract", issueConfirm: "An issued contract cannot be edited. Continue?", print: "Print / save PDF",
    markSigned: "Mark signed", signedConfirm: "Confirm the client signed? Upload the signed copy in the request attachments.",
    cancel: "Cancel contract", cancelConfirm: "Cancel this contract permanently?", issuedAt: "Issued", signedAt: "Signed",
    locked: "This contract is issued and its terms are locked. To change it: cancel it and create a new one.",
    signedHint: "After the client signs the printed copy, scan it, upload it under “Attachments” on the request page, then press “Mark signed”.",
    draftNote: "Draft — the default terms are a starting template that needs legal review before use.",
    forRequest: "Request", empty: "No contracts yet. Open a request and press “Create contract”.", issued: "Contract issued", signed: "Signature recorded", cancelled: "Contract cancelled",
    companyTemplate: "Contract terms template", companyTemplateHelp: "Used for every new contract. Leave empty to use the platform's starter template.",
    st: { draft: "Draft", issued: "Issued", signed: "Signed", cancelled: "Cancelled" },
  },
  notify: {
    title: "Notifications", whatsapp: "Send WhatsApp update", whatsappHint: "Opens WhatsApp with a ready status message — review it and press send.",
    emailOn: "An automatic email goes to the client when the status changes (if they have an email).", emailOff: "Automatic email is not enabled yet (mail settings not added in Vercel).",
    noEmail: "The client has no email — use WhatsApp.", sent: "Sent", failed: "Failed", skipped: "Not sent", opened: "WhatsApp opened",
    email: "Email", wa: "WhatsApp", none: "No notifications yet.",
  },
  team: {
    title: "Team", invite: "Invite employee", invites: "Invitations awaiting sign-up", name: "Name", email: "Email",
    role: "Role", active: "Active", activate: "Activate", deactivate: "Deactivate", makeAdmin: "Make admin",
    makeStaff: "Make staff", revoke: "Revoke", you: "You",
    inviteHelp: "Add the employee's email and role, then ask them to create their account from “Invited employee” with the same email — it activates automatically.",
    lastAdmin: "At least one active admin must remain", self: "You cannot change your own role",
  },
  company: {
    title: "Company details", help: "Used later in quotations, contracts and tax invoices. No invoices are issued in this phase.",
    legalAr: "Legal name (Arabic)", legalEn: "Legal name (English)", cr: "Commercial registration", vat: "VAT number (15 digits)",
    phone: "Phone", email: "Email", website: "Website", bank: "Bank", iban: "IBAN",
  },
  activity: { title: "Activity log", when: "Time", who: "User", action: "Action", entity: "Item", insert: "Created", update: "Updated", delete: "Deleted",
    entities: { clients: "Client", requests: "Request", request_notes: "Note", attachments: "Attachment", profiles: "Employee", staff_invitations: "Invitation", organizations: "Company", contracts: "Contract", notifications: "Notification" } },
  errors: {
    generic: "Something went wrong. Please try again.", forbidden: "You don't have permission for this action.", notFound: "Item not found.",
    validation: "Please check the entered data.", vat: "VAT number must be 15 digits starting and ending with 3",
    cr: "Commercial registration is 10 digits", phone: "Invalid mobile number", email: "Invalid email", iban: "IBAN starts with SA followed by 22 digits",
    postal: "Postal code is 5 digits", building: "Building number is 4 digits", additional: "Additional number is 4 digits",
  },
};

export type { Dict };

export async function getLang(): Promise<Lang> {
  const c = await cookies();
  return c.get("lang")?.value === "en" ? "en" : "ar";
}

export async function getDict(): Promise<{ lang: Lang; t: Dict; dir: "rtl" | "ltr" }> {
  const lang = await getLang();
  return { lang, t: lang === "en" ? en : ar, dir: lang === "en" ? "ltr" : "rtl" };
}

export function dictFor(lang: Lang): Dict {
  return lang === "en" ? en : ar;
}
