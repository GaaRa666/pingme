import { Body, Controller, Post } from '@nestjs/common';
import { PrismaService } from '../prisma.service';

// используем глобальный fetch
declare const fetch: any;

@Controller('telegram')
export class TelegramController {
  constructor(private readonly db: PrismaService) {}

  @Post('webhook')
  async webhook(@Body() update: any) {
    const message = update.message;
    if (!message) {
      return { ok: true };
    }

    const chatId = String(message.chat.id);
    const from = message.from;
    const tgId = String(from.id);
    const text: string = message.text ?? '';

    if (text === '/start') {
      // на всякий случай создаём/обновляем пользователя
      let user = await this.db.user.findUnique({
        where: { tgId },
      });

      if (!user) {
        user = await this.db.user.create({
          data: {
            tgId,
            firstName: from.first_name,
            lastName: from.last_name,
            username: from.username,
          },
        });
      }

      const existingChannel = await this.db.channel.findFirst({
        where: { userId: user.id, chatId },
      });

      if (!existingChannel) {
        await this.db.channel.create({
          data: {
            type: 'telegram',
            chatId,
            userId: user.id,
          },
        });
      }

      const url = `https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`;

      await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text:
            'Привет! Открой Mini App через меню бота, чтобы создать своё первое напоминание.',
        }),
      });
    }

    return { ok: true };
  }
}
