const nodemailer = require('nodemailer');
const env = require('../database/env');

function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: env.EMAIL_USER,
    pass: env.EMAIL_PASS
  }
});

const FROM_ADDRESS = env.EMAIL_USER
  ? `"FisioFit Clínica" <${env.EMAIL_USER}>`
  : '"FisioFit Clínica" <no-reply@fisiofit.local>';

class EmailService {
  static async canSend() {
    return Boolean(env.EMAIL_USER && env.EMAIL_PASS && !env.IS_TEST);
  }

  static async enviarConfirmacionCita(destinatario, nombrePaciente, fecha, hora, tipo) {
    if (!(await this.canSend())) return;
    try {
      await transporter.sendMail({
        from: FROM_ADDRESS,
        to: destinatario,
        subject: 'Reserva Confirmada - FisioFit',
        html: `
          <div style="font-family: sans-serif; color: #16292A;">
            <h2 style="color: #008080;">Hola, ${escapeHtml(nombrePaciente)}</h2>
            <p>Tu cita ha sido reservada correctamente.</p>
            <div style="background: #F6F9F9; padding: 15px; border-radius: 8px; margin: 20px 0; border: 1px solid #DAE5E5;">
              <p><strong>Fecha:</strong> ${escapeHtml(fecha)}</p>
              <p><strong>Hora:</strong> ${escapeHtml(hora)}</p>
              <p><strong>Tipo:</strong> ${escapeHtml(tipo)}</p>
            </div>
            <p>Si necesitas cancelarla, puedes hacerlo desde tu área personal.</p>
            <p><em>El equipo de FisioFit</em></p>
          </div>
        `
      });
    } catch (error) {
      console.error('Error enviando email de confirmación:', error.message);
    }
  }

  static async enviarAvisoFisio(nombrePaciente, fecha, hora, tipo, motivo, emailFisio = null) {
    if (!(await this.canSend())) return;
    const destino = emailFisio || env.EMAIL_USER;
    if (!destino) return;
    try {
      await transporter.sendMail({
        from: FROM_ADDRESS,
        to: destino,
        subject: 'Nueva Cita Reservada - FisioFit',
        html: `
          <div style="font-family: sans-serif; color: #16292A;">
            <h3 style="color: #008080;">Nueva reserva recibida</h3>
            <ul>
              <li><strong>Paciente:</strong> ${escapeHtml(nombrePaciente)}</li>
              <li><strong>Fecha:</strong> ${escapeHtml(fecha)} a las ${escapeHtml(hora)}</li>
              <li><strong>Tipo:</strong> ${escapeHtml(tipo)}</li>
              <li><strong>Motivo:</strong> ${escapeHtml(motivo || 'Sin especificar')}</li>
            </ul>
          </div>
        `
      });
    } catch (error) {
      console.error('Error enviando aviso al fisioterapeuta:', error.message);
    }
  }

  static async enviarCancelacion(destinatario, nombrePaciente, fecha, hora, emailFisio = null) {
    if (!(await this.canSend())) return;
    try {
      await transporter.sendMail({
        from: FROM_ADDRESS,
        to: destinatario,
        subject: 'Cita Cancelada - FisioFit',
        html: `
          <div style="font-family: sans-serif; color: #16292A;">
            <p>Hola, ${escapeHtml(nombrePaciente)}:</p>
            <p>Te confirmamos que tu cita del <strong>${escapeHtml(fecha)}</strong> a las <strong>${escapeHtml(hora)}</strong> ha sido cancelada.</p>
          </div>
        `
      });

      if (emailFisio) {
        await transporter.sendMail({
          from: FROM_ADDRESS,
          to: emailFisio,
          subject: 'Cita Cancelada en Agenda - FisioFit',
          html: `
            <div style="font-family: sans-serif; color: #16292A;">
              <p>La cita del paciente <strong>${escapeHtml(nombrePaciente)}</strong> prevista para el <strong>${escapeHtml(fecha)} (${escapeHtml(hora)})</strong> ha quedado cancelada y el hueco vuelve a estar libre.</p>
            </div>
          `
        });
      }
    } catch (error) {
      console.error('Error enviando email de cancelación:', error.message);
    }
  }

  static async enviarRecuperacionPassword(destinatario, nombreUsuario, resetUrl) {
    if (!(await this.canSend())) return;
    try {
      await transporter.sendMail({
        from: FROM_ADDRESS,
        to: destinatario,
        subject: 'Recuperación de Contraseña - FisioFit',
        html: `
          <div style="font-family: sans-serif; color: #16292A;">
            <h2 style="color: #008080;">Restablecer contraseña</h2>
            <p>Hola, ${escapeHtml(nombreUsuario)}. Hemos recibido una solicitud para cambiar tu contraseña en FisioFit.</p>
            <p style="margin: 24px 0;">
              <a href="${escapeHtml(resetUrl)}" style="background:#008080;color:#ffffff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold;">
                Crear nueva contraseña
              </a>
            </p>
            <p style="font-size: 0.9rem; color: #4A6365;">Este enlace caduca en 30 minutos. Si no solicitaste este cambio, ignora este correo.</p>
          </div>
        `
      });
    } catch (error) {
      console.error('Error enviando email de recuperación:', error.message);
    }
  }
}

module.exports = EmailService;
module.exports.escapeHtml = escapeHtml;
