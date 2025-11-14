import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { Cron, CronExpression } from '@nestjs/schedule';

// используем глобальный fetch из Node 22, чтобы TS не ругался
declare const fetch: any;

type CreateReminderDto = {
  text: string;
  dueAt: string; // ISO-строка из фронта
  timezone?: string;
  repeatCron?: string;
};

@Injectable()
export class RemindersService {
  constructor(private readonly db: PrismaService) {}

  list(userId: string) {
    return this.db.reminder.findMany({
      where: { userId },
      orderBy: { dueAt: 'asc' },
    });
  }

  create(userId: string, dto: CreateReminderDto) {
    return this.db.reminder.create({
      data: {
        userId,
        text: dto.text,
        dueAt: new Date(dto.dueAt),
        timezone: dto.timezone,
        repeatCron: dto.repeatCron,
      },
    });
  }

  private async sendTelegram(chatId: string, text: string) {
    const url = `https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`;

    await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
      }),
    });
  }

  // простой крон: раз в минуту смотрим просроченные напоминания
  @Cron(CronExpression.EVERY_MINUTE)
  async tick() {
    const now = new Date();

    const dueReminders = await this.db.reminder.findMany({
      where: {
        enabled: true,
        sentAt: null,
        dueAt: { lte: now },
      },
      include: {
        user: {
          include: { channels: true },
        },
      },
    });

    for (const reminder of dueReminders) {
      const channel = reminder.user.channels.find(
        (c) => c.type === 'telegram',
      );

      if (channel) {
        await this.sendTelegram(channel.chatId, `🔔 ${reminder.text}`);
      }

      await this.db.reminder.update({
        where: { id: reminder.id },
        data: { sentAt: new Date() },
      });
    }
  }
}
