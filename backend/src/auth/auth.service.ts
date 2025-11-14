import { Injectable, UnauthorizedException } from '@nestjs/common';
import * as crypto from 'crypto';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma.service';

type TelegramUser = {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
};

@Injectable()
export class AuthService {
  constructor(
    private readonly jwt: JwtService,
    private readonly db: PrismaService,
  ) {}

  private verifyInitData(initData: string, botToken: string): boolean {
    const params = new URLSearchParams(initData);
    const hash = params.get('hash') ?? '';
    params.delete('hash');

    const dataCheck = Array.from(params.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}=${v}`)
      .join('\n');

    const secretKey = crypto
      .createHmac('sha256', 'WebAppData')
      .update(botToken)
      .digest();

    const hmac = crypto
      .createHmac('sha256', secretKey)
      .update(dataCheck)
      .digest('hex');

    return hmac === hash;
  }

  async loginWithTelegram(initData: string) {
    const ok = this.verifyInitData(initData, process.env.TELEGRAM_BOT_TOKEN!);
    if (!ok) throw new UnauthorizedException('Bad initData');

    const params = new URLSearchParams(initData);
    const userJson = params.get('user');
    if (!userJson) throw new UnauthorizedException('No user in initData');

    const userObj = JSON.parse(userJson) as TelegramUser;
    const { id, first_name, last_name, username } = userObj;

    let user = await this.db.user.findUnique({
      where: { tgId: String(id) },
    });

    if (!user) {
      user = await this.db.user.create({
        data: {
          tgId: String(id),
          firstName: first_name,
          lastName: last_name,
          username,
        },
      });
    }

    const token = await this.jwt.signAsync({ sub: user.id });
    return { token, user };
  }
}
