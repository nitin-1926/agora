import { IrisMail } from "irismail/server";

export async function sendCode(to: string, code: string, minutes: number): Promise<void> {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("GMAIL_USER and GMAIL_APP_PASSWORD must be set to send email");
    }
    console.log(`[dev] No mail account configured. Code for ${to}: ${code}`);
    return;
  }
  await new IrisMail({ auth: { user, pass } }).sendMail({
    from: user,
    to,
    subject: `${code} is your Agora code`,
    html: `<p>Your Agora code is:</p>
<p style="font-size:24px;font-weight:600;letter-spacing:4px">${code}</p>
<p>It expires in ${minutes} minutes. If you didn't ask for it, you can ignore this email.</p>`,
  });
}
