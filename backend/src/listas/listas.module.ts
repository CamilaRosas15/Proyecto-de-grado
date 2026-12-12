import { Module } from '@nestjs/common';
import { ListasController } from './listas.controller';
import { ListasService } from './listas.service';
import { UsersModule } from '../users/users.module';
import { SupabaseService } from '../supabase/supabase.service';
import { AuthService } from '../auth/auth.service';

@Module({
  imports: [UsersModule],
  controllers: [ListasController],
  providers: [ListasService, SupabaseService, AuthService],
})
export class ListasModule {}
