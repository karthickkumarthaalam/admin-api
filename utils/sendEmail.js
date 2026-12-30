const crypto = require("crypto");
const path = require("path");
const fs = require("fs").promises;
require("dotenv").config();

const sendEmail = async ({
  toEmail,
  subject,
  htmlContent,
  attachments = [],
}) => {
  try {
    const apiUrl = process.env.ZEPTO_API_URL;
    const token = process.env.ZEPTO_SEND_MAIL_TOKEN;

    if (!apiUrl || !token) {
      throw new Error("ZeptoMail API URL or API token is missing");
    }

    const authorization = token.startsWith("Zoho-enczapikey ")
      ? token
      : `Zoho-enczapikey ${token}`;

    const normalAttachments = [];
    const inlineImages = [];

    for (const attachment of attachments) {
      let fileBuffer;

      if (attachment.path) {
        fileBuffer = await fs.readFile(attachment.path);
      } else if (attachment.content !== undefined) {
        fileBuffer = Buffer.isBuffer(attachment.content)
          ? attachment.content
          : Buffer.from(
              attachment.content,
              attachment.encoding === "base64" ? "base64" : "utf8",
            );
      } else {
        throw new Error(
          `Attachment ${attachment.filename || ""} has no path or content`,
        );
      }

      const fileName =
        attachment.filename ||
        (attachment.path ? path.basename(attachment.path) : "attachment");

      const mimeType = attachment.contentType || "application/octet-stream";

      const fileData = {
        name: fileName,
        mime_type: mimeType,
        content: fileBuffer.toString("base64"),
      };

      if (attachment.cid) {
        inlineImages.push({
          ...fileData,
          cid: attachment.cid,
        });
      } else {
        normalAttachments.push(fileData);
      }
    }

    const payload = {
      from: {
        address: process.env.ZEPTO_FROM_EMAIL,
        name: process.env.ZEPTO_FROM_NAME || "Thaalam Media",
      },
      to: [
        {
          email_address: {
            address: toEmail,
          },
        },
      ],
      subject,
      htmlbody: htmlContent,
    };

    if (normalAttachments.length > 0) {
      payload.attachments = normalAttachments;
    }

    if (inlineImages.length > 0) {
      payload.inline_images = inlineImages;
    }

    // Optional: only configure this if you have a verified bounce address.
    if (process.env.ZEPTO_BOUNCE_ADDRESS) {
      payload.bounce_address = process.env.ZEPTO_BOUNCE_ADDRESS;
    }

    const response = await fetch(apiUrl, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: authorization,
      },
      body: JSON.stringify(payload),
    });

    const responseText = await response.text();

    let result;

    try {
      result = responseText ? JSON.parse(responseText) : {};
    } catch {
      result = { message: responseText };
    }

    if (!response.ok) {
      console.error("Zoho CPaaS API error:", {
        status: response.status,
        response: result,
      });

      throw new Error(
        result.message || `Email API failed with status ${response.status}`,
      );
    }

    return result;
  } catch (error) {
    console.error("Zoho CPaaS email sending error:", error);
    throw new Error(`Failed to send email: ${error.message}`);
  }
};

const logoAttachment = {
  filename: "thaalam-logo.png",
  path: path.join(__dirname, "../public/assets/thaalam-logo.png"),
  cid: "logoimage",
};

const emailLayout = (bodyContent) => `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <style>
    @media only screen and (max-width: 600px) {
      .email-wrapper { width: 100% !important; padding: 16px 0 !important; }
      .email-card { width: 100% !important; border-radius: 0 !important; }
      .email-body { padding: 28px 24px 0 24px !important; }
      .email-logo { padding: 16px 24px 24px 24px !important; }
      .email-footer { padding: 20px 24px !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:#f2f2f2;font-family:'Segoe UI',Arial,sans-serif;">

  <table width="100%" cellpadding="0" cellspacing="0" class="email-wrapper" style="background-color:#f2f2f2;padding:40px 0;">
    <tr>
      <td align="center" style="padding:0 16px;">
        <table width="100%" cellpadding="0" cellspacing="0" class="email-card" style="max-width:560px;background-color:#ffffff;border-radius:10px;overflow:hidden;border:1px solid #e2e2e2;">

          <!-- Red top accent bar -->
          <tr>
            <td style="background-color:#cc0000;height:4px;"></td>
          </tr>

          <!-- Body -->
          <tr>
            <td class="email-body" style="padding:40px 48px 0 48px;color:#1a1a1a;font-size:15px;line-height:1.8;">
              ${bodyContent}
            </td>
          </tr>

          <!-- Logo bottom left -->
          <tr>
            <td class="email-logo" style="padding:16px 48px 32px 48px;">
              <img src="cid:logoimage" alt="Thaalam Media" style="width:110px;display:block;" />
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td class="email-footer" style="background-color:#1a1a1a;padding:22px 48px;border-radius:0 0 10px 10px;">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td>
                    <p style="margin:0 0 3px 0;font-size:13px;font-weight:600;color:#ffffff;letter-spacing:0.4px;">Thaalam media GmbH</p>
                    <p style="margin:0;font-size:11px;color:#777777;">&copy; ${new Date().getFullYear()} All rights reserved &nbsp;|&nbsp; Do not reply to this email</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>

</body>
</html>
`;

const generateOTP = () => crypto.randomInt(100000, 999999).toString();

const sendOtpEmail = async (toEmail, toName, otp) => {
  const htmlContent = emailLayout(`
    <h2 style="margin:0 0 16px 0;color:#111111;">Hello ${toName},</h2>
    <p>Your OTP for password reset is:</p>
    <div style="text-align:center;background:#fff7f7;padding:20px;border-radius:6px;    margin:20px 0;">
      <h1 style="color:#cc0000;letter-spacing:4px;font-size:32px;margin:0;">${otp}</h1>
      <p style="font-size:13px;color:#666;margin:8px 0 0 0;">This OTP is valid for <strong>5 minutes</strong></p>
    </div>
    <p>Regards,<br/><strong>Thaalam media GmbH</strong></p>
  `);

  return await sendEmail({
    toEmail,
    subject: "Your Password Reset OTP",
    htmlContent,
    attachments: [logoAttachment],
  });
};

const resendOtpEmail = async (toEmail, toName, otp) => {
  const htmlContent = emailLayout(`
    <h2 style="margin:0 0 16px 0;color:#111111;">Hello ${toName},</h2>
    <p>As requested, we've generated a new One-Time Password (OTP) for your account verification.</p>
    <div style="text-align:center;background:#fff7f7;padding:20px;border-radius:6px;margin:20px 0;">
      <h1 style="color:#cc0000;letter-spacing:4px;font-size:32px;margin:0;">${otp}</h1>
      <p style="font-size:13px;color:#666;margin:8px 0 0 0;">This OTP is valid for <strong>5 minutes</strong>.</p>
    </div>

    <p>
      If you didn't request a new OTP, you can safely ignore this email.
      Your previous OTP is no longer valid.
    </p>

    <p>
      Regards,<br/>
      <strong>Thaalam Media GmbH</strong>
    </p>
  `);

  return await sendEmail({
    toEmail,
    subject: "Your New Verification OTP",
    htmlContent,
    attachments: [logoAttachment],
  });
};

const verificationEmail = async (toEmail, toName, otp) => {
  const htmlContent = emailLayout(`
    <h2 style="margin:0 0 16px 0;color:#111111;">Hello ${toName},</h2>
    <p>Verify your account using the OTP below:</p>
    <div style="text-align:center;background:#fff7f7;padding:20px;border-radius:6px;    margin:20px 0;">
      <h1 style="color:#cc0000;letter-spacing:4px;font-size:32px;margin:0;">${otp}</h1>
      <p style="font-size:13px;color:#666;margin:8px 0 0 0;">This OTP is valid for <strong>5 minutes</strong></p>
    </div>
    <p>Regards,<br/><strong>Thaalam media GmbH</strong></p>
  `);

  return await sendEmail({
    toEmail,
    subject: "Verification OTP",
    htmlContent,
    attachments: [logoAttachment],
  });
};

const sendExpiryEmail = async (toEmail, toName, expiryDate) => {
  const htmlContent = emailLayout(`
    <h2 style="margin:0 0 16px 0;color:#111111;">Hello ${toName},</h2>
    <p>Your subscription is expired!!!</p>
    <p>Please renew to continue enjoying our services.</p>
    <p style="margin-top:24px;">Regards,<br/><strong>Thaalam media GmbH</strong></p>
  `);

  return await sendEmail({
    toEmail,
    subject: "Subscription Expiry Notice",
    htmlContent,
    attachments: [logoAttachment],
  });
};

const sendPreExpiryEmail = async (toEmail, toName, expiryDate) => {
  const htmlContent = emailLayout(`
    <h2 style="margin:0 0 16px 0;color:#111111;">Hello ${toName},</h2>
    <p>Your subscription is expiring on:</p>
    <div style="text-align:center;background:#fff7f7;padding:16px;border-radius:6px;    margin:20px 0;">
      <h2 style="color:#cc0000;margin:0;">${expiryDate}</h2>
    </div>
    <p>Please renew to continue enjoying our services.</p>
    <p style="margin-top:24px;">Regards,<br/><strong>Thaalam media GmbH</strong></p>
  `);

  return await sendEmail({
    toEmail,
    subject: "Subscription Pre Expiry Notice",
    htmlContent,
    attachments: [logoAttachment],
  });
};

const sendGracePeriodEmail = async (toEmail, toName, expiryDate) => {
  const htmlContent = emailLayout(`
    <h2 style="margin:0 0 16px 0;color:#111111;">Hello ${toName},</h2>
    <p>Your subscription expired on:</p>
    <div style="text-align:center;background:#fff7f7;padding:16px;border-radius:6px;    margin:20px 0;">
      <h2 style="color:#cc0000;margin:0;">${expiryDate}</h2>
    </div>
    <p>You are now in a <strong>3-day grace period</strong>. During this time, you can still renew your subscription to avoid losing access to our services.</p>
    <p>Please renew your package before the grace period ends to continue enjoying uninterrupted service.</p>
    <p style="margin-top:24px;">Regards,<br/><strong>Thaalam media GmbH</strong></p>
  `);

  return await sendEmail({
    toEmail,
    subject: "Subscription Grace Period Notice",
    htmlContent,
    attachments: [logoAttachment],
  });
};

const sendRjPasswordEmail = async (toEmail, toName, plainPassword) => {
  const htmlContent = emailLayout(`
    <h2 style="margin:0 0 16px 0;color:#111111;">Hi ${toName},</h2>
    <p>Welcome to <strong>Thaalam Media</strong>!</p>
    <p>Your User profile has been successfully created. Here are your login credentials:</p>
    <div style="background:#fff7f7;border-radius:6px;padding:16px;margin:20px 0;    ">
      <p style="margin:0 0 8px 0;"><strong>Email:</strong> ${toEmail}</p>
      <p style="margin:0;"><strong>Password:</strong> ${plainPassword}</p>
    </div>
    <p>You can now log in to Admin dashboard and manage your profile and content.</p>
    <a href="https://thaalam.ch/A8J3K9Z5QW" style="display:inline-block;padding:12px 24px;background-color:#cc0000;color:#ffffff;border-radius:4px;text-decoration:none;font-weight:bold;">Login Now</a>
    <p style="margin-top:24px;">Please keep this information safe and secure.</p>
    <p>Regards,<br/><strong>Thaalam media GmbH</strong></p>
  `);

  return await sendEmail({
    toEmail,
    subject: "Your User profile Credentials - Thaalam Media",
    htmlContent,
    attachments: [logoAttachment],
  });
};

const sendEnquiryEmail = async (toEmail, toName, subjectText, messageText) => {
  const htmlContent = emailLayout(`
    <h2 style="margin:0 0 16px 0;color:#111111;">Hello ${toName},</h2>
    <p>Thank you for getting in touch with <strong>Thaalam Media</strong>!</p>
    <p>We have received your enquiry and our team will get back to you soon.</p>
    <div style="background:#f9f9f9;border-radius:6px;padding:16px;margin:20px 0;  solid #111111;">
      <h3 style="margin:0 0 10px 0;font-size:15px;">Your Enquiry Details:</h3>
      <p style="margin:0 0 6px 0;">${subjectText}</p>
      <p style="margin:0;">${messageText}</p>
    </div>
    <p>We appreciate your interest and will respond as quickly as possible.</p>
    <p style="margin-top:24px;">Regards,<br/><strong>Thaalam media GmbH</strong></p>
  `);

  return await sendEmail({
    toEmail,
    subject: "We've Received Your Enquiry - Thaalam Media",
    htmlContent,
    attachments: [logoAttachment],
  });
};

const sendCareerEmail = async (toEmail, toName, subjectText) => {
  const htmlContent = emailLayout(`
    <h2 style="margin:0 0 16px 0;color:#111111;">Hello ${toName},</h2>
    <p>Thank you for applying to <strong>Thaalam Media</strong>!</p>
    <p>We have successfully received your application. Our recruitment team will carefully review your profile and get back to you if your qualifications match our requirements.</p>
    <div style="background:#f9f9f9;border-radius:6px;padding:16px;margin:20px 0;  solid #111111;">
      <h3 style="margin:0 0 10px 0;font-size:15px;">Your Application Summary:</h3>
      <p style="margin:0;"><strong>Position Applied:</strong> ${subjectText}</p>
    </div>
    <p>Please note: If your profile is shortlisted, our HR team will contact you within the next few weeks.</p>
    <p>We appreciate the time and effort you put into your application, and we wish you the best of luck in the process.</p>
    <p style="margin-top:24px;">Regards,<br/><strong>Thaalam Media HR Team</strong></p>
  `);

  return await sendEmail({
    toEmail,
    subject: "Thank you for Applying - Thaalam Media",
    htmlContent,
    attachments: [logoAttachment],
  });
};

const sendPodcastCreatorEmail = async (toEmail, toName) => {
  const htmlContent = emailLayout(`
    <h2 style="margin:0 0 16px 0;color:#111111;">Hello ${toName},</h2>
    <p>Thank you for applying to become a <strong>Podcast Creator</strong> with <strong>Thaalam Media</strong>.</p>
    <p>We've received your application and our <strong>Admin Team</strong> will review your details shortly.</p>
    <div style="background:#fff7f7;border-radius:6px;padding:16px;margin:20px 0;    ">
      <p style="margin:0 0 6px 0;"><strong>Current Status:</strong> <span style="color:#cc0000;">Pending Verification</span></p>
      <p style="margin:0;font-size:13px;color:#666;">Once your profile is verified, you will receive a separate email with your podcast creator <strong>login credentials</strong> (username and temporary password).</p>
    </div>
    <p>After your account is activated, you'll be able to:</p>
    <ul style="margin:8px 0 16px 18px;padding:0;font-size:14px;">
      <li>Upload and manage your podcast episodes</li>
      <li>Submit podcasts for admin review</li>
      <li>Get your approved podcasts published on the main Thaalam application</li>
    </ul>
    <p>If you have any questions in the meantime, feel free to reply to this email.</p>
    <p style="margin-top:24px;">Warm regards,<br/><strong>Thaalam media GmbH</strong></p>
  `);

  return await sendEmail({
    toEmail,
    subject: "Thank you for Applying as Podcast Creator - Thaalam",
    htmlContent,
    attachments: [logoAttachment],
  });
};

const creatorCredentialSharing = async (toName, toEmail, password) => {
  const htmlContent = emailLayout(`
    <h2 style="margin:0 0 16px 0;">Podcast Creator Access Approved</h2>
    <p>Hello <strong>${toName}</strong>,</p>
    <p>Congratulations! Your Podcast Creator profile is verified and approved by Thaalam.</p>
    <p>You can now log in to your <strong>Podcast Publishing Dashboard</strong> using these credentials:</p>
    <div style="background:#fff7f7;border-radius:6px;padding:16px;margin:20px 0;    ">
      <p style="margin:0 0 8px 0;"><strong>Email:</strong> ${toEmail}</p>
      <p style="margin:0;"><strong>Temporary Password:</strong> ${password}</p>
    </div>
    <p style="margin:20px 0;">
      <a href="https://thaalam.ch/PODCAST-CREATOR/" style="display:inline-block;padding:12px 24px;background-color:#cc0000;color:#ffffff;border-radius:4px;text-decoration:none;font-weight:bold;">Open Podcast Creator Portal</a>
    </p>
    <p>This account is authorization-controlled. Any podcasts you publish will go to admin review before it becomes public on the main podcast page.</p>
    <p>Please change your password after your first login (optional but recommended).</p>
    <p style="margin-top:24px;">Warm Regards,<br/><strong>Thaalam Media</strong></p>
  `);

  return await sendEmail({
    toEmail,
    subject: "Podcast Creator Portal Access - Approved",
    htmlContent,
    attachments: [logoAttachment],
  });
};

const creatorRejectionTemplate = async (toName, toEmail, reason) => {
  const htmlContent = emailLayout(`
    <h2 style="margin:0 0 16px 0;color:#111111;">Podcast Creator Request Update</h2>
    <p>Hello ${toName},</p>
    <p>Your Podcast Creator request was reviewed, but unfortunately it was not approved at this time.</p>
    <div style="background:#f9f9f9;border-radius:6px;padding:16px;margin:20px 0;    ">
      <p style="margin:0 0 8px 0;"><strong>Status:</strong> <span style="color:#cc0000;">Rejected</span></p>
      <p style="margin:0;"><strong>Reason:</strong> ${reason}</p>
    </div>
    <p>You may correct and reapply anytime. If you need help, just reply to this mail.</p>
    <p style="margin-top:24px;">Regards,<br/><strong>Thaalam Media</strong></p>
  `);

  return await sendEmail({
    toEmail,
    subject: "Podcast Creator Request - Reviewed",
    htmlContent,
    attachments: [logoAttachment],
  });
};

const sendCreatorOTP = async (toName, toEmail, otp) => {
  const htmlContent = emailLayout(`
    <h2 style="margin:0 0 16px 0;color:#111111;">Hello ${toName},</h2>
    <p>We received a request to reset your password for your Podcast Creator account.</p>
    <div style="text-align:center;background:#fff7f7;padding:20px;border-radius:6px;    margin:20px 0;">
      <h1 style="color:#cc0000;letter-spacing:4px;font-size:32px;margin:0;">${otp}</h1>
      <p style="font-size:13px;color:#666;margin:8px 0 0 0;">This OTP is valid for <strong>5 minutes</strong></p>
    </div>
    <p style="font-size:14px;color:#444;">If you did not request this, you can safely ignore this email — your account is still secure.</p>
    <p style="margin-top:24px;">Warm Regards,<br/><strong>Thaalam Media</strong></p>
  `);

  return await sendEmail({
    toEmail,
    subject: "Your Password Reset OTP",
    htmlContent,
    attachments: [logoAttachment],
  });
};

const sendCrewAccessEmail = async (toEmail, plainPassword) => {
  const htmlContent = emailLayout(`
    <h2 style="margin:0 0 16px 0;color:#cc0000;">Crew Portal Access Activated</h2>
    <p>Your crew access for <strong>Thaalam Media</strong> has been activated.</p>
    <div style="background:#fff7f7;border-radius:6px;padding:16px;margin:20px 0;    ">
      <p style="margin:0 0 8px 0;"><strong>Email:</strong> ${toEmail}</p>
      <p style="margin:0;"><strong>Temporary Password:</strong> ${plainPassword}</p>
    </div>
    <p>Please login using the link below:</p>
    <a href="https://thaalam.ch/crew-portal" style="display:inline-block;padding:12px 24px;background-color:#cc0000;color:#ffffff;border-radius:4px;text-decoration:none;font-weight:bold;">Login to Crew Portal</a>
    <p style="margin-top:16px;">⚠ We recommend changing your password after first login.</p>
    <p style="margin-top:24px;">Regards,<br/><strong>Thaalam media GmbH</strong></p>
  `);

  return await sendEmail({
    toEmail,
    subject: "Crew Portal Access - Thaalam Media",
    htmlContent,
    attachments: [logoAttachment],
  });
};

const sendCrewOtpEmail = async (toEmail, otp) => {
  const htmlContent = emailLayout(`
    <h2 style="margin:0 0 16px 0;color:#111111;">Hello,</h2>
    <p>We received a request to reset your crew portal password.</p>
    <div style="text-align:center;background:#fff7f7;padding:20px;border-radius:6px;    margin:20px 0;">
      <p style="margin:0;font-size:13px;color:#666;">Your OTP Code</p>
      <h1 style="color:#cc0000;letter-spacing:6px;font-size:34px;margin:8px 0 0 0;">${otp}</h1>
      <p style="font-size:13px;color:#888;margin:8px 0 0 0;">Valid for 5 minutes</p>
    </div>
    <p style="font-size:14px;color:#444;">Enter this OTP in the password reset screen to create a new password.</p>
    <p style="font-size:14px;color:#777;">If you did not request a password reset, you can safely ignore this email.</p>
    <p style="margin-top:24px;">Regards,<br/><strong>Thaalam media GmbH</strong></p>
  `);

  return await sendEmail({
    toEmail,
    subject: "Your OTP for Password Reset - Thaalam Crew Access",
    htmlContent,
    attachments: [logoAttachment],
  });
};

const sendDonationReceiptEmail = async ({
  toEmail,
  donorName,
  referenceNumber,
  amount,
  currency,
  paymentMethod,
  donationDate,
}) => {
  const htmlContent = emailLayout(`
    <h2 style="margin:0 0 16px;color:#111111;">
      Thank You for Supporting Thaalam
    </h2>

    <p style="font-size:15px;line-height:26px;color:#444;">
      Dear <strong>${donorName}</strong>,
    </p>

    <p style="font-size:15px;line-height:26px;color:#444;">
      Thank you for your generous contribution to <strong>Thaalam</strong>.
    </p>

    <p style="font-size:15px;line-height:26px;color:#444;">
      Your support helps us preserve Tamil language, culture, music, and
      community initiatives while connecting Tamils across Switzerland and
      around the world.
    </p>

    <p style="font-size:15px;line-height:26px;color:#444;">
      Every donation, regardless of its size, makes a meaningful impact.
      We sincerely appreciate your generosity.
    </p>

    <div
      style="
        margin:30px 0;
        border:1px solid #eeeeee;
        border-radius:10px;
        overflow:hidden;
      "
    >

      <div
        style="
          background:#cc0000;
          color:#ffffff;
          padding:14px 20px;
          font-size:16px;
          font-weight:bold;
        "
      >
        Donation Summary
      </div>

      <table
        width="100%"
        cellpadding="0"
        cellspacing="0"
        style="border-collapse:collapse;background:#ffffff;"
      >

        <tr>
          <td
            style="
              padding:14px 20px;
              border-bottom:1px solid #f1f1f1;
              color:#666;
            "
          >
            Donation Reference
          </td>

          <td
            align="right"
            style="
              padding:14px 20px;
              border-bottom:1px solid #f1f1f1;
              font-weight:600;
              color:#111;
            "
          >
            ${referenceNumber}
          </td>
        </tr>

        <tr>
          <td
            style="
              padding:14px 20px;
              border-bottom:1px solid #f1f1f1;
              color:#666;
            "
          >
            Donation Amount
          </td>

          <td
            align="right"
            style="
              padding:14px 20px;
              border-bottom:1px solid #f1f1f1;
              font-weight:bold;
              font-size:18px;
              color:#cc0000;
            "
          >
            ${currency} ${amount}
          </td>
        </tr>

        <tr>
          <td
            style="
              padding:14px 20px;
              border-bottom:1px solid #f1f1f1;
              color:#666;
            "
          >
            Payment Method
          </td>

          <td
            align="right"
            style="
              padding:14px 20px;
              border-bottom:1px solid #f1f1f1;
              text-transform:capitalize;
              font-weight:600;
            "
          >
            ${paymentMethod}
          </td>
        </tr>

        <tr>
          <td
            style="
              padding:14px 20px;
              color:#666;
            "
          >
            Donation Date
          </td>

          <td
            align="right"
            style="
              padding:14px 20px;
              font-weight:600;
            "
          >
            ${donationDate}
          </td>
        </tr>

      </table>
    </div>
    <p
      style="
        margin-top:30px;
        font-size:15px;
        color:#444;
        line-height:26px;
      "
    >
      Thank you once again for standing with Thaalam.
    </p>

    <p
      style="
        margin-top:25px;
        color:#444;
      "
    >
      Warm regards,<br/>
      <strong>Thaalam Media GmbH</strong><br/>
      
    </p>
  `);

  return await sendEmail({
    toEmail,
    subject: "❤️ Thank You for Supporting Thaalam",
    htmlContent,
    attachments: [logoAttachment],
  });
};

const sendMonthlySubscriptionActivatedEmail = async ({
  toEmail,
  donorName,
  amount,
  currency,
  paymentMethod,
  subscriptionId,
  nextBillingDate,
}) => {
  const htmlContent = emailLayout(`
    <h2 style="margin:0 0 16px;color:#111111;">
      Welcome to the Thaalam Family
    </h2>

    <p style="font-size:15px;line-height:26px;color:#444;">
      Dear <strong>${donorName}</strong>,
    </p>

    <p style="font-size:15px;line-height:26px;color:#444;">
      Thank you for becoming a <strong>Monthly Supporter</strong> of Thaalam.
    </p>

    <p style="font-size:15px;line-height:26px;color:#444;">
      Your recurring contribution allows us to preserve Tamil language,
      culture, music, community events, and meaningful initiatives for Tamils
      living across Switzerland and around the world.
    </p>

    <p style="font-size:15px;line-height:26px;color:#444;">
      Your generosity helps us continue our mission every single month.
      We are grateful to have you with us.
    </p>

    <div
      style="
        margin:30px 0;
        border:1px solid #eeeeee;
        border-radius:10px;
        overflow:hidden;
      "
    >

      <div
        style="
          background:#cc0000;
          color:#ffffff;
          padding:14px 20px;
          font-size:16px;
          font-weight:bold;
        "
      >
        Subscription Details
      </div>

      <table
        width="100%"
        cellpadding="0"
        cellspacing="0"
        style="border-collapse:collapse;background:#ffffff;"
      >

        <tr>
          <td style="padding:14px 20px;border-bottom:1px solid #f1f1f1;color:#666;">
            Monthly Donation
          </td>

          <td
            align="right"
            style="
              padding:14px 20px;
              border-bottom:1px solid #f1f1f1;
              font-size:18px;
              font-weight:bold;
              color:#cc0000;
            "
          >
            ${currency} ${amount}
          </td>
        </tr>

        <tr>
          <td style="padding:14px 20px;border-bottom:1px solid #f1f1f1;color:#666;">
            Payment Method
          </td>

          <td
            align="right"
            style="
              padding:14px 20px;
              border-bottom:1px solid #f1f1f1;
              text-transform:capitalize;
              font-weight:600;
            "
          >
            ${paymentMethod}
          </td>
        </tr>

        <tr>
          <td style="padding:14px 20px;border-bottom:1px solid #f1f1f1;color:#666;">
            Next Billing Date
          </td>

          <td
            align="right"
            style="
              padding:14px 20px;
              border-bottom:1px solid #f1f1f1;
              font-weight:600;
            "
          >
            ${nextBillingDate}
          </td>
        </tr>

        <tr>
          <td style="padding:14px 20px;color:#666;">
            Subscription ID
          </td>

          <td
            align="right"
            style="
              padding:14px 20px;
              font-weight:600;
              font-size:13px;
            "
          >
            ${subscriptionId}
          </td>
        </tr>

      </table>

    </div>

    <p
      style="
        margin-top:30px;
        color:#444;
        font-size:15px;
        line-height:26px;
      "
    >
      We look forward to continuing this journey together.
    </p>

    <p style="margin-top:24px;color:#444;">
      Warm regards,<br/>
      <strong>Thaalam Media GmbH</strong><br/>
      
    </p>
  `);

  return await sendEmail({
    toEmail,
    subject: "🎉 Welcome as a Monthly Supporter of Thaalam",
    htmlContent,
    attachments: [logoAttachment],
  });
};

const sendMonthlyRenewalEmail = async ({
  toEmail,
  donorName,
  amount,
  currency,
  paymentMethod,
  paymentDate,
  invoiceId,
  nextBillingDate,
}) => {
  const htmlContent = emailLayout(`
    <h2 style="margin:0 0 16px;color:#111111;">
      Monthly Donation Received
    </h2>

    <p style="font-size:15px;line-height:26px;color:#444;">
      Dear <strong>${donorName}</strong>,
    </p>

    <p style="font-size:15px;line-height:26px;color:#444;">
      Thank you for your continued support of <strong>Thaalam</strong>.
    </p>

    <p style="font-size:15px;line-height:26px;color:#444;">
      We've successfully received your monthly contribution. Your generosity
      allows us to continue preserving Tamil language, culture, music,
      community initiatives, and meaningful programs for Tamils across
      Switzerland and around the world.
    </p>

    <p style="font-size:15px;line-height:26px;color:#444;">
      Your ongoing support makes everything we do possible, and we sincerely
      appreciate your trust in our mission.
    </p>

    <div
      style="
        margin:30px 0;
        border:1px solid #eeeeee;
        border-radius:10px;
        overflow:hidden;
      "
    >

      <div
        style="
          background:#cc0000;
          color:#ffffff;
          padding:14px 20px;
          font-size:16px;
          font-weight:bold;
        "
      >
        Payment Summary
      </div>

      <table
        width="100%"
        cellpadding="0"
        cellspacing="0"
        style="border-collapse:collapse;background:#ffffff;"
      >

        <tr>
          <td
            style="
              padding:14px 20px;
              border-bottom:1px solid #f1f1f1;
              color:#666;
            "
          >
            Donation Amount
          </td>

          <td
            align="right"
            style="
              padding:14px 20px;
              border-bottom:1px solid #f1f1f1;
              font-size:18px;
              font-weight:bold;
              color:#cc0000;
            "
          >
            ${currency} ${amount}
          </td>
        </tr>

        <tr>
          <td
            style="
              padding:14px 20px;
              border-bottom:1px solid #f1f1f1;
              color:#666;
            "
          >
            Payment Method
          </td>

          <td
            align="right"
            style="
              padding:14px 20px;
              border-bottom:1px solid #f1f1f1;
              text-transform:capitalize;
              font-weight:600;
            "
          >
            ${paymentMethod}
          </td>
        </tr>

        <tr>
          <td
            style="
              padding:14px 20px;
              border-bottom:1px solid #f1f1f1;
              color:#666;
            "
          >
            Payment Date
          </td>

          <td
            align="right"
            style="
              padding:14px 20px;
              border-bottom:1px solid #f1f1f1;
              font-weight:600;
            "
          >
            ${paymentDate}
          </td>
        </tr>

        <tr>
          <td
            style="
              padding:14px 20px;
              border-bottom:1px solid #f1f1f1;
              color:#666;
            "
          >
            Invoice Reference
          </td>

          <td
            align="right"
            style="
              padding:14px 20px;
              font-weight:600;
            "
          >
            ${invoiceId}
          </td>
        </tr>

        <tr>
          <td
            style="
              padding:14px 20px;
              color:#666;
            "
          >
            Next Billing Date
          </td>

          <td
            align="right"
            style="
              padding:14px 20px;
              font-weight:600;
            "
          >
            ${nextBillingDate}
          </td>
        </tr>

      </table>

    </div>


    <p
      style="
        margin-top:30px;
        color:#444;
        font-size:15px;
        line-height:26px;
      "
    >
      We truly appreciate your continued generosity and support.
    </p>

    <p style="margin-top:24px;color:#444;">
      Warm regards,<br/>
      <strong>Thaalam Media GmbH</strong><br/>
    </p>
  `);

  return await sendEmail({
    toEmail,
    subject: "Your Monthly Donation Has Been Received",
    htmlContent,
    attachments: [logoAttachment],
  });
};

const sendSubscriptionCancelledEmail = async ({
  toEmail,
  donorName,
  subscriptionId,
  monthlyAmount,
  currency,
  cancelledDate,
}) => {
  const htmlContent = emailLayout(`
    <h2 style="margin:0 0 16px;color:#111111;">
      Subscription Cancelled
    </h2>

    <p style="font-size:15px;line-height:26px;color:#444;">
      Dear <strong>${donorName}</strong>,
    </p>

    <p style="font-size:15px;line-height:26px;color:#444;">
      This email confirms that your monthly donation subscription has been
      cancelled successfully.
    </p>

    <p style="font-size:15px;line-height:26px;color:#444;">
      No future automatic donations will be charged to your payment method.
      Your support has made a meaningful difference in helping us preserve
      Tamil language, culture, music, and community initiatives.
    </p>

    <p style="font-size:15px;line-height:26px;color:#444;">
      We sincerely thank you for every contribution you've made to Thaalam.
      Your generosity has helped us continue our mission, and we hope to
      welcome you back whenever you're ready.
    </p>

    <div
      style="
        margin:30px 0;
        border:1px solid #eeeeee;
        border-radius:10px;
        overflow:hidden;
      "
    >

      <div
        style="
          background:#cc0000;
          color:#ffffff;
          padding:14px 20px;
          font-size:16px;
          font-weight:bold;
        "
      >
        Cancellation Summary
      </div>

      <table
        width="100%"
        cellpadding="0"
        cellspacing="0"
        style="border-collapse:collapse;background:#ffffff;"
      >

        <tr>
          <td
            style="
              padding:14px 20px;
              border-bottom:1px solid #f1f1f1;
              color:#666;
            "
          >
            Subscription ID
          </td>

          <td
            align="right"
            style="
              padding:14px 20px;
              border-bottom:1px solid #f1f1f1;
              font-weight:600;
              font-size:13px;
            "
          >
            ${subscriptionId}
          </td>
        </tr>

        <tr>
          <td
            style="
              padding:14px 20px;
              border-bottom:1px solid #f1f1f1;
              color:#666;
            "
          >
            Monthly Donation
          </td>

          <td
            align="right"
            style="
              padding:14px 20px;
              border-bottom:1px solid #f1f1f1;
              font-size:18px;
              font-weight:bold;
              color:#cc0000;
            "
          >
            ${currency} ${monthlyAmount}
          </td>
        </tr>

        <tr>
          <td
            style="
              padding:14px 20px;
              color:#666;
            "
          >
            Cancelled On
          </td>

          <td
            align="right"
            style="
              padding:14px 20px;
              font-weight:600;
            "
          >
            ${cancelledDate}
          </td>
        </tr>

      </table>

    </div>

    <p
      style="
        margin-top:30px;
        color:#444;
        font-size:15px;
        line-height:26px;
      "
    >
      Thank you once again for your generosity and support.
    </p>

    <p style="margin-top:24px;color:#444;">
      Warm regards,<br/>
      <strong>Thaalam Media GmbH</strong><br/>
    </p>
  `);

  return await sendEmail({
    toEmail,
    subject: "Your Monthly Donation Has Been Cancelled",
    htmlContent,
    attachments: [logoAttachment],
  });
};

const sendRefundInitiatedEmail = async ({
  toEmail,
  donorName,
  paymentReference,
  refundId,
  amount,
  currency,
  paymentMethod,
}) => {
  const htmlContent = emailLayout(`
    <h2 style="margin:0 0 16px;color:#111111;">
      Refund Initiated
    </h2>

    <p style="font-size:15px;line-height:26px;color:#444;">
      Dear <strong>${donorName}</strong>,
    </p>

    <p style="font-size:15px;line-height:26px;color:#444;">
      We've successfully received your refund request and have initiated the
      refund through <strong>Stripe</strong>.
    </p>

    <p style="font-size:15px;line-height:26px;color:#444;">
      Your refund is now being processed and will be credited back to your
      original payment method.
    </p>

    <p style="font-size:15px;line-height:26px;color:#444;">
      Depending on your bank or card issuer, refunds typically appear within
      <strong>5–10 business days</strong>.
    </p>

    <div
      style="
        margin:30px 0;
        border:1px solid #eeeeee;
        border-radius:10px;
        overflow:hidden;
      "
    >

      <div
        style="
          background:#cc0000;
          color:#ffffff;
          padding:14px 20px;
          font-size:16px;
          font-weight:bold;
        "
      >
        Refund Details
      </div>

      <table
        width="100%"
        cellpadding="0"
        cellspacing="0"
        style="border-collapse:collapse;background:#ffffff;"
      >

        <tr>
          <td style="padding:14px 20px;border-bottom:1px solid #f1f1f1;color:#666;">
            Payment Reference
          </td>

          <td
            align="right"
            style="padding:14px 20px;border-bottom:1px solid #f1f1f1;font-weight:600;"
          >
            ${paymentReference}
          </td>
        </tr>

        <tr>
          <td style="padding:14px 20px;border-bottom:1px solid #f1f1f1;color:#666;">
            Refund Reference
          </td>

          <td
            align="right"
            style="padding:14px 20px;border-bottom:1px solid #f1f1f1;font-weight:600;"
          >
            ${refundId}
          </td>
        </tr>

        <tr>
          <td style="padding:14px 20px;border-bottom:1px solid #f1f1f1;color:#666;">
            Refund Amount
          </td>

          <td
            align="right"
            style="padding:14px 20px;border-bottom:1px solid #f1f1f1;font-size:18px;font-weight:bold;color:#cc0000;"
          >
            ${currency} ${amount}
          </td>
        </tr>

        <tr>
          <td style="padding:14px 20px;border-bottom:1px solid #f1f1f1;color:#666;">
            Original Payment Method
          </td>

          <td
            align="right"
            style="padding:14px 20px;border-bottom:1px solid #f1f1f1;text-transform:capitalize;font-weight:600;"
          >
            ${paymentMethod}
          </td>
        </tr>

        <tr>
          <td style="padding:14px 20px;color:#666;">
            Status
          </td>

          <td
            align="right"
            style="padding:14px 20px;font-weight:bold;color:#f59e0b;"
          >
            Processing
          </td>
        </tr>

      </table>

    </div>

    <div
      style="
        background:#fff8e8;
        border-left:4px solid #f59e0b;
        padding:18px;
        border-radius:6px;
        margin-top:25px;
      "
    >
      <p
        style="
          margin:0;
          color:#555;
          font-size:14px;
          line-height:24px;
        "
      >
        You don't need to take any further action. Once Stripe completes
        the refund, the amount will automatically be credited to your original
        payment method.
      </p>
    </div>

    <p
      style="
        margin-top:30px;
        color:#444;
        font-size:15px;
        line-height:26px;
      "
    >
      Thank you for supporting Thaalam. If you have any questions regarding
      your refund, please don't hesitate to contact our support team.
    </p>

    <p style="margin-top:24px;color:#444;">
      Warm regards,<br/>
      <strong>Thaalam Media GmbH</strong><br/>
    </p>
  `);

  return await sendEmail({
    toEmail,
    subject: "Your Refund Has Been Initiated",
    htmlContent,
    attachments: [logoAttachment],
  });
};

const sendRefundCompletedEmail = async ({
  toEmail,
  donorName,
  paymentReference,
  refundId,
  amount,
  currency,
  paymentMethod,
  refundedAt,
}) => {
  const htmlContent = emailLayout(`
    <h2 style="margin:0 0 16px;color:#111111;">
      Your Refund Has Been Completed
    </h2>

    <p style="font-size:15px;line-height:26px;color:#444;">
      Dear <strong>${donorName}</strong>,
    </p>

    <p style="font-size:15px;line-height:26px;color:#444;">
      We're writing to let you know that your refund has been successfully
      processed.
    </p>

    <p style="font-size:15px;line-height:26px;color:#444;">
      The refunded amount has been returned to your original payment method.
      Depending on your bank or card issuer, it may take a short period before
      the transaction appears in your account.
    </p>

    <div
      style="
        margin:30px 0;
        border:1px solid #eeeeee;
        border-radius:10px;
        overflow:hidden;
      "
    >

      <div
        style="
          background:#16a34a;
          color:#ffffff;
          padding:14px 20px;
          font-size:16px;
          font-weight:bold;
        "
      >
        Refund Summary
      </div>

      <table
        width="100%"
        cellpadding="0"
        cellspacing="0"
        style="border-collapse:collapse;background:#ffffff;"
      >

        <tr>
          <td
            style="
              padding:14px 20px;
              border-bottom:1px solid #f1f1f1;
              color:#666;
            "
          >
            Payment Reference
          </td>

          <td
            align="right"
            style="
              padding:14px 20px;
              border-bottom:1px solid #f1f1f1;
              font-weight:600;
            "
          >
            ${paymentReference}
          </td>
        </tr>

        <tr>
          <td
            style="
              padding:14px 20px;
              border-bottom:1px solid #f1f1f1;
              color:#666;
            "
          >
            Refund Reference
          </td>

          <td
            align="right"
            style="
              padding:14px 20px;
              border-bottom:1px solid #f1f1f1;
              font-weight:600;
            "
          >
            ${refundId}
          </td>
        </tr>

        <tr>
          <td
            style="
              padding:14px 20px;
              border-bottom:1px solid #f1f1f1;
              color:#666;
            "
          >
            Refunded Amount
          </td>

          <td
            align="right"
            style="
              padding:14px 20px;
              border-bottom:1px solid #f1f1f1;
              font-size:18px;
              font-weight:bold;
              color:#16a34a;
            "
          >
            ${currency} ${amount}
          </td>
        </tr>

        <tr>
          <td
            style="
              padding:14px 20px;
              border-bottom:1px solid #f1f1f1;
              color:#666;
            "
          >
            Original Payment Method
          </td>

          <td
            align="right"
            style="
              padding:14px 20px;
              border-bottom:1px solid #f1f1f1;
              text-transform:capitalize;
              font-weight:600;
            "
          >
            ${paymentMethod}
          </td>
        </tr>

        <tr>
          <td
            style="
              padding:14px 20px;
              color:#666;
            "
          >
            Refund Date
          </td>

          <td
            align="right"
            style="
              padding:14px 20px;
              font-weight:600;
            "
          >
            ${refundedAt}
          </td>
        </tr>

      </table>

    </div>

    <p
      style="
        margin-top:30px;
        color:#444;
        font-size:15px;
        line-height:26px;
      "
    >
      Although your donation has been refunded, we sincerely appreciate your
      willingness to support Thaalam. Every contribution helps us preserve
      Tamil language, culture, and our community initiatives.
    </p>

    <p
      style="
        margin-top:15px;
        color:#444;
        font-size:15px;
        line-height:26px;
      "
    >
      We hope to have the opportunity to welcome your support again in the future.
    </p>

    <p style="margin-top:24px;color:#444;">
      Warm regards,<br/>
      <strong>Thaalam Media GmbH</strong><br/>
    </p>
  `);

  return await sendEmail({
    toEmail,
    subject: "Your Refund Has Been Completed",
    htmlContent,
    attachments: [logoAttachment],
  });
};

const sendPaymentFailedEmail = async ({
  toEmail,
  donorName,
  amount,
  currency,
  paymentMethod,
  failureReason,
  attemptDate,
}) => {
  const htmlContent = emailLayout(`
    <h2 style="margin:0 0 16px;color:#111111;">
      We Couldn't Process Your Monthly Donation
    </h2>

    <p style="font-size:15px;line-height:26px;color:#444;">
      Dear <strong>${donorName}</strong>,
    </p>

    <p style="font-size:15px;line-height:26px;color:#444;">
      Unfortunately, we were unable to process your latest monthly donation.
    </p>

    <p style="font-size:15px;line-height:26px;color:#444;">
      This usually happens due to an expired card, insufficient funds,
      or your bank declining the transaction.
    </p>

    <p style="font-size:15px;line-height:26px;color:#444;">
      Stripe will automatically retry the payment based on its retry schedule.
      If the payment continues to fail, your subscription may eventually be cancelled.
    </p>

    <div
      style="
        margin:30px 0;
        border:1px solid #eeeeee;
        border-radius:10px;
        overflow:hidden;
      "
    >

      <div
        style="
          background:#f59e0b;
          color:#ffffff;
          padding:14px 20px;
          font-size:16px;
          font-weight:bold;
        "
      >
        Payment Details
      </div>

      <table
        width="100%"
        cellpadding="0"
        cellspacing="0"
        style="border-collapse:collapse;background:#ffffff;"
      >

        <tr>
          <td style="padding:14px 20px;border-bottom:1px solid #f1f1f1;color:#666;">
            Amount
          </td>

          <td
            align="right"
            style="padding:14px 20px;border-bottom:1px solid #f1f1f1;font-size:18px;font-weight:bold;color:#cc0000;"
          >
            ${currency} ${amount}
          </td>
        </tr>

        <tr>
          <td style="padding:14px 20px;border-bottom:1px solid #f1f1f1;color:#666;">
            Payment Method
          </td>

          <td
            align="right"
            style="padding:14px 20px;border-bottom:1px solid #f1f1f1;font-weight:600;text-transform:capitalize;"
          >
            ${paymentMethod || "Unknown"}
          </td>
        </tr>

        <tr>
          <td style="padding:14px 20px;border-bottom:1px solid #f1f1f1;color:#666;">
            Attempt Date
          </td>

          <td
            align="right"
            style="padding:14px 20px;border-bottom:1px solid #f1f1f1;font-weight:600;"
          >
            ${attemptDate}
          </td>
        </tr>

        <tr>
          <td style="padding:14px 20px;color:#666;">
            Failure Reason
          </td>

          <td
            align="right"
            style="padding:14px 20px;font-weight:600;color:#dc2626;"
          >
            ${failureReason || "Payment could not be processed"}
          </td>
        </tr>

      </table>

    </div>

    <div style="text-align:center;margin:35px 0;">
      <a
        href="https://thaalam.ch"
        style="
          display:inline-block;
          background:#cc0000;
          color:#ffffff;
          text-decoration:none;
          padding:14px 30px;
          border-radius:8px;
          font-weight:bold;
        "
      >
        Update Payment Method
      </a>
    </div>

    <p style="margin-top:25px;color:#444;">
      Thank you for supporting Thaalam.
    </p>

    <p style="margin-top:20px;">
      Warm regards,<br/>
      <strong>Thaalam Media GmbH</strong><br/>
    </p>
  `);

  return await sendEmail({
    toEmail,
    subject: "⚠️ Action Required: Monthly Donation Payment Failed",
    htmlContent,
    attachments: [logoAttachment],
  });
};

const sendSubscriptionReactivatedEmail = async ({
  toEmail,
  donorName,
  amount,
  currency,
  paymentMethod,
  nextBillingDate,
}) => {
  const htmlContent = emailLayout(`
    <h2 style="margin:0 0 16px;color:#111111;">
      Welcome Back!
    </h2>

    <p style="font-size:15px;line-height:26px;color:#444;">
      Dear <strong>${donorName}</strong>,
    </p>

    <p style="font-size:15px;line-height:26px;color:#444;">
      Great news!
    </p>

    <p style="font-size:15px;line-height:26px;color:#444;">
      Your monthly donation subscription has been successfully reactivated.
    </p>

    <p style="font-size:15px;line-height:26px;color:#444;">
      We're delighted to continue this journey together. Your support helps
      us preserve Tamil culture, organize community events, and create
      meaningful experiences for future generations.
    </p>

    <div
      style="
        margin:30px 0;
        border:1px solid #eeeeee;
        border-radius:10px;
        overflow:hidden;
      "
    >

      <div
        style="
          background:#16a34a;
          color:#ffffff;
          padding:14px 20px;
          font-size:16px;
          font-weight:bold;
        "
      >
        Subscription Details
      </div>

      <table
        width="100%"
        cellpadding="0"
        cellspacing="0"
        style="border-collapse:collapse;background:#ffffff;"
      >

        <tr>
          <td style="padding:14px 20px;border-bottom:1px solid #f1f1f1;color:#666;">
            Monthly Donation
          </td>

          <td
            align="right"
            style="padding:14px 20px;border-bottom:1px solid #f1f1f1;font-size:18px;font-weight:bold;color:#16a34a;"
          >
            ${currency} ${amount}
          </td>
        </tr>

        <tr>
          <td style="padding:14px 20px;border-bottom:1px solid #f1f1f1;color:#666;">
            Payment Method
          </td>

          <td
            align="right"
            style="padding:14px 20px;border-bottom:1px solid #f1f1f1;font-weight:600;text-transform:capitalize;"
          >
            ${paymentMethod}
          </td>
        </tr>

        <tr>
          <td style="padding:14px 20px;color:#666;">
            Next Billing Date
          </td>

          <td
            align="right"
            style="padding:14px 20px;font-weight:600;"
          >
            ${nextBillingDate}
          </td>
        </tr>

      </table>

    </div>

    <div
      style="
        background:#f0fdf4;
        border-left:4px solid #16a34a;
        padding:18px;
        border-radius:6px;
      "
    >
      <p style="margin:0;color:#555;font-size:14px;line-height:24px;">
        ❤️ Thank you for continuing to support Thaalam. Your generosity enables
        us to preserve Tamil heritage and strengthen our community every month.
      </p>
    </div>

    <p style="margin-top:25px;color:#444;">
      We're grateful to have you back with us.
    </p>

    <p style="margin-top:20px;">
      Warm regards,<br/>
      <strong>Thaalam Media GmbH</strong><br/>
    </p>
  `);

  return await sendEmail({
    toEmail,
    subject: "Your Monthly Donation Has Been Reactivated",
    htmlContent,
    attachments: [logoAttachment],
  });
};

const sendSponsorshipEmail = async ({
  toEmail,
  sponsorName,
  packageName,
  amount,
  amountPaid,
  amountDue,
  currency,
  paymentStatus,
}) => {
  const safe = (value) =>
    String(value ?? "—").replace(
      /[&<>"']/g,
      (char) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[char],
    );
  const subject = "Your Thaalam sponsorship is confirmed";
  const htmlContent = emailLayout(`
    <p>Dear ${safe(sponsorName)},</p>
    <p>Your sponsorship has been created successfully. Here are the details:</p>
    <table cellpadding="8" cellspacing="0" style="border-collapse:collapse;width:100%;">
      <tr><td><strong>Package</strong></td><td>${safe(packageName)}</td></tr>
      <tr><td><strong>Total amount</strong></td><td>${safe(currency)} ${safe(amount)}</td></tr>
      <tr><td><strong>Amount received</strong></td><td>${safe(currency)} ${safe(amountPaid)}</td></tr>
      <tr><td><strong>Balance due</strong></td><td>${safe(currency)} ${safe(amountDue)}</td></tr>
      <tr><td><strong>Payment status</strong></td><td>${safe(paymentStatus)}</td></tr>
    </table>
    <p>Thank you for supporting Thaalam Media.</p>
  `);
  return sendEmail({
    toEmail,
    subject,
    htmlContent,
    attachments: [logoAttachment],
  });
};

const sendSponsorshipPaymentLinkEmail = async ({
  toEmail,
  sponsorName,
  sponsorshipReference,
  amount,
  currency,
  paymentUrl,
}) => {
  const safe = (value) =>
    String(value ?? "—").replace(
      /[&<>"']/g,
      (char) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[char],
    );
  const htmlContent = emailLayout(`
    <h2 style="margin:0 0 16px 0;color:#111111;">Sponsorship Payment Request</h2>
    <p>Dear ${safe(sponsorName)},</p>
    <p>Please use the link below to arrange your sponsorship payment.</p>
    <p><strong>Amount requested:</strong> ${safe(currency)} ${safe(amount)}</p>
    <p><strong>Sponsorship reference:</strong> ${safe(sponsorshipReference)}</p>
    <p style="margin:24px 0;">
      <a href="${safe(paymentUrl)}" style="background:#cc0000;color:#ffffff;padding:12px 20px;text-decoration:none;border-radius:4px;">
        Continue to Thaalam
      </a>
    </p>
    <p>If you have any questions, please contact the Thaalam team.</p>
    <p>Warm regards,<br/><strong>Thaalam Media GmbH</strong></p>
  `);

  return sendEmail({
    toEmail,
    subject: "Your Thaalam sponsorship payment request",
    htmlContent,
    attachments: [logoAttachment],
  });
};

const sendMembershipPaymentLinkEmail = async ({
  toEmail,
  memberName,
  membershipReference,
  amount,
  currency,
  paymentUrl,
}) => {
  const safe = (value) =>
    String(value ?? "—").replace(
      /[&<>"']/g,
      (char) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[char],
    );
  const htmlContent = emailLayout(`
    <h2 style="margin:0 0 16px 0;color:#111111;">Membership Payment Request</h2>
    <p>Dear ${safe(memberName)},</p>
    <p>Please use the link below to arrange your membership payment.</p>
    <p><strong>Amount requested:</strong> ${safe(currency)} ${safe(amount)}</p>
    <p><strong>Membership reference:</strong> ${safe(membershipReference)}</p>
    <p style="margin:24px 0;">
      <a href="${safe(paymentUrl)}" style="background:#cc0000;color:#ffffff;padding:12px 20px;text-decoration:none;border-radius:4px;">
        Continue to Thaalam
      </a>
    </p>
    <p>If you have any questions, please contact the Thaalam team.</p>
    <p>Warm regards,<br/><strong>Thaalam Media GmbH</strong></p>
  `);

  return sendEmail({
    toEmail,
    subject: "Your Thaalam membership payment request",
    htmlContent,
    attachments: [logoAttachment],
  });
};

const sendSponsorRegistrationThankYouEmail = async ({
  toEmail,
  sponsorName,
}) => {
  const safeSponsorName = String(sponsorName ?? "—").replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[char],
  );
  const htmlContent = emailLayout(`
    <h2 style="margin:0 0 16px 0;color:#111111;">Thank You for Registering as a Sponsor</h2>
    <p style="font-size:15px;line-height:26px;color:#444;">Dear <strong>${safeSponsorName}</strong>,</p>
    <p style="font-size:15px;line-height:26px;color:#444;">Thank you for registering as a sponsor with <strong>Thaalam Media</strong>. We have received your registration and appreciate your support.</p>
    <div style="background:#fff7f7;border-radius:6px;padding:16px;margin:20px 0;">
      <p style="margin:0 0 6px 0;"><strong>Current Status:</strong> <span style="color:#cc0000;">Pending Review</span></p>
      <p style="margin:0;font-size:13px;color:#666;">Our team will review your registration and contact you with an update.</p>
    </div>
    <p style="margin-top:24px;">Warm regards,<br/><strong>Thaalam Media GmbH</strong></p>
  `);

  return sendEmail({
    toEmail,
    subject: "Thank you for your sponsor registration",
    htmlContent,
    attachments: [logoAttachment],
  });
};

const sendDonationSubscriptionReminderEmail = async ({
  toEmail,
  donorName,
  amount,
  currency,
  billingDate,
  daysBefore,
}) => {
  const safe = (value) =>
    String(value ?? "").replace(
      /[&<>"']/g,
      (char) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[char],
    );
  const htmlContent = emailLayout(`
    <h2 style="margin:0 0 16px;color:#111111;">
      Upcoming Monthly Donation
    </h2>
    <p style="font-size:15px;line-height:26px;color:#444;">
      Dear <strong>${safe(donorName)}</strong>,
    </p>
    <p style="font-size:15px;line-height:26px;color:#444;">
      This is a reminder that your monthly donation of
      <strong>${safe(currency)} ${safe(amount)}</strong> is scheduled to renew
      on <strong>${safe(billingDate)}</strong> (in ${safe(daysBefore)} days).
    </p>
    <p style="font-size:15px;line-height:26px;color:#444;">
      Your donation will be processed automatically using your payment method
      on file. Thank you for your continued support of Thaalam.
    </p>
    <p style="margin-top:20px;color:#444;">
      Warm regards,<br/>
      <strong>Thaalam Media GmbH</strong>
    </p>
  `);

  return sendEmail({
    toEmail,
    subject: `Reminder: Your Thaalam donation renews in ${daysBefore} days`,
    htmlContent,
    attachments: [logoAttachment],
  });
};

module.exports = {
  sendEmail,
  sendOtpEmail,
  resendOtpEmail,
  verificationEmail,
  sendExpiryEmail,
  sendPreExpiryEmail,
  sendGracePeriodEmail,
  generateOTP,
  sendRjPasswordEmail,
  sendEnquiryEmail,
  sendCareerEmail,
  sendPodcastCreatorEmail,
  creatorCredentialSharing,
  creatorRejectionTemplate,
  sendCreatorOTP,
  sendCrewOtpEmail,
  sendCrewAccessEmail,
  sendDonationReceiptEmail,
  sendMonthlySubscriptionActivatedEmail,
  sendMonthlyRenewalEmail,
  sendSubscriptionCancelledEmail,
  sendRefundInitiatedEmail,
  sendRefundCompletedEmail,
  sendPaymentFailedEmail,
  sendSubscriptionReactivatedEmail,
  sendSponsorshipEmail,
  sendSponsorshipPaymentLinkEmail,
  sendMembershipPaymentLinkEmail,
  sendSponsorRegistrationThankYouEmail,
  sendDonationSubscriptionReminderEmail,
};
