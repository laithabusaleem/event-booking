/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ["pdfkit", "qrcode", "@prisma/client"],
};

export default nextConfig;
