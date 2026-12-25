import nodemailer from 'nodemailer';
import config from '../config';

const sendMailer = async ({
  to,
  subject,
  text,
  html,
}: {
  to: string;
  subject: string;
  text?: string;
  html?: string;
}) => {
  const transporter = nodemailer.createTransport({
    host: config.email.host,
    port: Number(config.email.port),
    secure: Number(config.email.port) === 465,
    auth: {
      user: config.email.address,
      pass: config.email.pass,
    },
  });
  const info = await transporter.sendMail({
    from: `"Ovanoa" <${config.email.from}>`,
    to,
    subject,
    text,
    html,
  });

  console.log('Message sent:', info.messageId);
};

export default sendMailer;
