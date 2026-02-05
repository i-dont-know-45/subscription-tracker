import { emailTemplates } from "./email-template.js";
import dayjs from "dayjs";
import { EMAIL_USER } from "../config/env.js";
import Transporter from "../config/nodemailer.js";

export const sendReminderEmail = async ({ to, type, subscription }) => {
  if (!to || !type)
    throw new Error(`Missing required parameters ${to} or ${type}`);

  const template = emailTemplates.find((t) => t.label === type);

  if (!template) throw new Error("Invalid email template type");

  const mailInfo = {
    userName: subscription.user.name,
    subscriptionName: subscription.name,
    renewalDate: dayjs(subscription.renewalDate).format("MMM D, YYYY"),
    planName: subscription.name,
    price: `${subscription.currency} ${subscription.price} ${subscription.frequency}`,
    paymentMethod: subscription.paymentMethod,
  };

  const message = template.generateBody(mailInfo);
  const subject = template.generateSubject(mailInfo);

  const mailOptions = {
    from: EMAIL_USER,
    to,
    subject,
    html: message,
  };

  Transporter.sendMail(mailOptions, (error, info) => {
    if (error) {
      return console.log("Error occurred: ", error);
    }
    console.log("Email sent successfully: ", info.response);
  });
};
