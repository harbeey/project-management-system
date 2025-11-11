import nodemailer from "nodemailer";

// Configure Nodemailer with SendGrid credentials
const transporter = nodemailer.createTransport({
  host: "smtp.sendgrid.net",
  port: 587,
  secure: false, // Use TLS
  auth: {
    user: "apikey", // SendGrid uses 'apikey' as the username
    pass: process.env.SENDGRID_API_KEY,
  },
});

export async function sendCollaborationEmail(
  toEmail,
  subject,
  bodyHtml,
  inviteLink
) {
  const mailOptions = {
    from: process.env.SENDER_EMAIL,
    to: toEmail,
    subject: subject,
    html: `
      ${bodyHtml}
      <p>Click the link below to accept the invitation:</p>
      <a href="${inviteLink}" target="_blank">Accept Invitation</a>
      <p>If you were not expecting this invitation, you can safely ignore this email.</p>
    `,
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    console.log(`Collaboration email sent to ${toEmail}.`);
    // Log the preview URL to the console so you can view the sent email
    console.log("Preview URL: %s", nodemailer.getTestMessageUrl(info));
  } catch (error) {
    console.error("Error sending email with Nodemailer:", error);
    throw new Error("Failed to send collaboration email.");
  }
}

export async function sendPasswordResetEmail(toEmail, resetLink) {
  const mailOptions = {
    from: process.env.SENDER_EMAIL,
    to: toEmail,
    subject: "Password Reset Request for Stride",
    html: `
      <p>You have requested a password reset for your Stride account.</p>
      <p>Click the link below to reset your password:</p>
      <a href="${resetLink}" target="_blank">Reset Password</a>
      <p>This link is valid for 1 hour. If you did not request a password reset, please ignore this email.</p>
    `,
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    console.log(`Password reset email sent to ${toEmail}.`);
    console.log("Preview URL: %s", nodemailer.getTestMessageUrl(info));
  } catch (error) {
    console.error("Error sending password reset email with Nodemailer:", error);
    throw new Error("Failed to send password reset email.");
  }
}
