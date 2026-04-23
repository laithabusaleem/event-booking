import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { PassThrough } from "stream";
import { Buffer } from "buffer";

function streamToBuffer(stream: NodeJS.ReadableStream): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    stream.on("data", (c) => chunks.push(c as Buffer));
    stream.on("end", () => resolve(Buffer.concat(chunks)));
    stream.on("error", reject);
  });
}

export const runtime = "nodejs";

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const u = await getCurrentUser();
  if (!u) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const ticket = await db.ticket.findFirst({
    where: { id: params.id, order: { userId: u.id } },
    include: { event: true, order: true, seat: true, tier: true },
  });
  if (!ticket) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const PDFDocument = (await import("pdfkit")).default;
  const QRCode = (await import("qrcode")).default;
  const checkUrl = `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/checkin/scan?token=${ticket.qrToken}`;
  const qrPng = await QRCode.toBuffer(checkUrl, { width: 180, margin: 1, type: "png" });

  const doc = new PDFDocument({ size: "A4", margin: 50 });
  const pass = new PassThrough();
  doc.pipe(pass);

  doc.fontSize(20).text(ticket.event.title, { align: "center" });
  doc.moveDown();
  doc.fontSize(12).text(ticket.event.venueName, { align: "center" });
  doc.text(new Date(ticket.event.startsAt).toLocaleString(), { align: "center" });
  doc.moveDown(2);
  doc.fontSize(16).text(`${ticket.tier.name} — ${ticket.seat.label}`, { align: "center" });
  const contentWidth = 400;
  const imgW = 180;
  const left = 50 + (contentWidth - imgW) / 2;
  doc.image(qrPng, left, doc.y, { width: imgW, height: imgW });
  doc.moveDown(8);
  doc.fontSize(8).fillColor("gray").text("Present this QR for check-in", { align: "center" });
  doc.end();

  const buffer = await streamToBuffer(pass);
  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="ticket-${ticket.id}.pdf"`,
    },
  });
}
