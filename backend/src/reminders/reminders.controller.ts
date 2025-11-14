import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { RemindersService } from './reminders.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

type CreateReminderBody = {
  text: string;
  dueAt: string;
  timezone?: string;
  repeatCron?: string;
};

@Controller('reminders')
@UseGuards(JwtAuthGuard)
export class RemindersController {
  constructor(private readonly remindersService: RemindersService) {}

  @Get()
  list(@Req() req: { userId: string }) {
    return this.remindersService.list(req.userId);
  }

  @Post()
  create(@Req() req: { userId: string }, @Body() body: CreateReminderBody) {
    return this.remindersService.create(req.userId, body);
  }
}
