import tls from "node:tls";

function createResponseReader(socket: tls.TLSSocket) {
  let buffer = "";
  let lines: string[] = [];
  const pending: Array<(response: string[]) => void> = [];
  const completed: string[][] = [];

  socket.on("data", (chunk: Buffer) => {
    buffer += chunk.toString("utf8");
    const parts = buffer.split("\r\n");
    buffer = parts.pop() ?? "";

    for (const line of parts) {
      lines.push(line);
      if (/^\d{3} /.test(line)) {
        const response = lines;
        lines = [];
        const resolve = pending.shift();
        if (resolve) resolve(response);
        else completed.push(response);
      }
    }
  });

  return () =>
    new Promise<string[]>((resolve) => {
      const response = completed.shift();
      if (response) resolve(response);
      else pending.push(resolve);
    });
}

export async function sendEmail({
  to,
  subject,
  html,
}: {
  to: string;
  subject: string;
  html: string;
}) {
  const gmailUser = process.env.GMAIL_USER;
  const gmailAppPassword = process.env.GMAIL_APP_PASSWORD;

  if (!gmailUser || !gmailAppPassword) {
    console.error("GMAIL_USER / GMAIL_APP_PASSWORD not set — skipping email send.");
    return { error: "Email is not configured yet (missing GMAIL_USER / GMAIL_APP_PASSWORD)." };
  }

  try {
    if (/[\r\n<>]/.test(to) || /[\r\n<>]/.test(gmailUser)) {
      throw new Error("Invalid email address.");
    }

    const socket = tls.connect({
      host: "smtp.gmail.com",
      port: 465,
      servername: "smtp.gmail.com",
    });
    socket.setTimeout(30_000, () => socket.destroy(new Error("SMTP connection timed out.")));
    const readResponse = createResponseReader(socket);

    await new Promise<void>((resolve, reject) => {
      socket.once("secureConnect", resolve);
      socket.once("error", reject);
    });

    const expect = async (codes: number[]) => {
      const response = await readResponse();
      const code = Number(response.at(-1)?.slice(0, 3));
      if (!codes.includes(code)) {
        throw new Error(`SMTP error: ${response.join(" ")}`);
      }
    };
    const command = async (value: string, codes: number[]) => {
      socket.write(`${value}\r\n`);
      await expect(codes);
    };

    await expect([220]);
    await command("EHLO localhost", [250]);
    await command("AUTH LOGIN", [334]);
    await command(Buffer.from(gmailUser).toString("base64"), [334]);
    await command(Buffer.from(gmailAppPassword).toString("base64"), [235]);
    await command(`MAIL FROM:<${gmailUser}>`, [250]);
    await command(`RCPT TO:<${to}>`, [250, 251]);
    await command("DATA", [354]);

    const encodedSubject = `=?UTF-8?B?${Buffer.from(subject.replace(/[\r\n]/g, " ")).toString("base64")}?=`;
    const encodedBody = Buffer.from(html, "utf8").toString("base64").match(/.{1,76}/g)?.join("\r\n") ?? "";
    const message = [
      `From: "HRMS" <${gmailUser}>`,
      `To: ${to}`,
      `Subject: ${encodedSubject}`,
      "MIME-Version: 1.0",
      'Content-Type: text/html; charset="UTF-8"',
      "Content-Transfer-Encoding: base64",
      "",
      encodedBody,
    ].join("\r\n").replace(/(^|\r\n)\./g, "$1..");
    socket.write(`${message}\r\n.\r\n`);
    await expect([250]);
    socket.write("QUIT\r\n");
    socket.end();

    return { error: null };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error sending email.";
    console.error("Failed to send email via Gmail:", message);
    return { error: `Failed to send confirmation email: ${message}` };
  }
}