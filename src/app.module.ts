import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AnalyticsModule } from './app/module/analytics/analytics.module';
import { AuthModule } from './app/module/auth/auth.module';
import { BannerModule } from './app/module/banner/banner.module';
import { CategoryModule } from './app/module/category/category.module';
import { ChatModule } from './app/module/chat/chat.module';
import { ContactModule } from './app/module/contact/contact.module';
import { NotificationModule } from './app/module/notification/notification.module';
import { ProductModule } from './app/module/product/product.module';
import { RatingModule } from './app/module/rating/rating.module';
import { SellerModule } from './app/module/seller/seller.module';
import { UserModule } from './app/module/user/user.module';
import { WishlistModule } from './app/module/wishlist/wishlist.module';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuthModule,
    UserModule,
    SellerModule,
    CategoryModule,
    BannerModule,
    ProductModule,
    WishlistModule,
    ChatModule,
    ContactModule,
    RatingModule,
    NotificationModule,
    AnalyticsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
