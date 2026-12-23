import './config';

import { Module } from '@nestjs/common';

import { AuthModule } from '../../core/auth';
import { NextcloudController } from './controller';
import {
  NextcloudMutationResolver,
  NextcloudServerConfigResolver,
  UserNextcloudResolver,
} from './resolver';
import { NextcloudService } from './service';

@Module({
  imports: [AuthModule],
  providers: [
    NextcloudService,
    NextcloudServerConfigResolver,
    UserNextcloudResolver,
    NextcloudMutationResolver,
  ],
  controllers: [NextcloudController],
  exports: [NextcloudService],
})
export class NextcloudModule {}
