import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { NotificationType } from 'prisma/generated/prisma/enums';
import { fileUpload } from 'src/app/helper/fileUploder';
import { PUBLIC_USER_SELECT } from 'src/app/helper/safeUser';
import { PrismaService } from 'src/prisma/prisma.service';

@Injectable()
export class ChatService {
  constructor(private readonly prisma: PrismaService) {}

  async startConversation(
    currentUserId: string,
    targetUserId: string,
    productId?: string,
  ) {
    if (currentUserId === targetUserId) {
      throw new BadRequestException('Cannot start a conversation with yourself');
    }

    const target = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      include: { seller: true },
    });
    if (!target) throw new NotFoundException('User not found');

    const current = await this.prisma.user.findUnique({
      where: { id: currentUserId },
      include: { seller: true },
    });
    if (!current) throw new NotFoundException('User not found');

    // Assign buyer/seller roles canonically based on who owns a shop or product
    let buyerId = currentUserId;
    let sellerId = targetUserId;

    if (productId) {
      const product = await this.prisma.product.findUnique({
        where: { id: productId },
        include: { seller: true },
      });
      if (product) {
        sellerId = product.seller.sellerId;
        buyerId =
          currentUserId === sellerId ? targetUserId : currentUserId;
      }
    } else if (current.seller && !target.seller) {
      sellerId = currentUserId;
      buyerId = targetUserId;
    }

    // Check existing conversation in either orientation
    let conversation = await this.prisma.conversation.findFirst({
      where: {
        OR: [
          { buyerId, sellerId },
          { buyerId: sellerId, sellerId: buyerId },
        ],
      },
      include: {
        buyer: { select: PUBLIC_USER_SELECT },
        seller: {
          select: {
            ...PUBLIC_USER_SELECT,
            seller: {
              select: { id: true, shopName: true, shopPhoto: true },
            },
          },
        },
        product: {
          select: { id: true, title: true, thumbnail: true, price: true },
        },
      },
    });

    if (!conversation) {
      conversation = await this.prisma.conversation.create({
        data: {
          buyerId,
          sellerId,
          productId: productId || null,
        },
        include: {
          buyer: { select: PUBLIC_USER_SELECT },
          seller: {
            select: {
              ...PUBLIC_USER_SELECT,
              seller: {
                select: { id: true, shopName: true, shopPhoto: true },
              },
            },
          },
          product: {
            select: { id: true, title: true, thumbnail: true, price: true },
          },
        },
      });
    }

    return conversation;
  }

  async getConversations(userId: string) {
    const conversations = await this.prisma.conversation.findMany({
      where: {
        OR: [{ buyerId: userId }, { sellerId: userId }],
      },
      include: {
        buyer: { select: PUBLIC_USER_SELECT },
        seller: {
          select: {
            ...PUBLIC_USER_SELECT,
            seller: {
              select: { id: true, shopName: true, shopPhoto: true },
            },
          },
        },
        product: {
          select: { id: true, title: true, thumbnail: true, price: true },
        },
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
      orderBy: { lastMessageAt: 'desc' },
    });

    const withUnread = await Promise.all(
      conversations.map(async (conv) => {
        const unreadCount = await this.prisma.message.count({
          where: {
            conversationId: conv.id,
            senderId: { not: userId },
            isRead: false,
          },
        });
        return {
          ...conv,
          lastMessage: conv.messages[0] || null,
          unreadCount,
        };
      }),
    );

    return withUnread;
  }

  async getMessages(userId: string, conversationId: string) {
    const conversation = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
    });
    if (!conversation) throw new NotFoundException('Conversation not found');
    if (conversation.buyerId !== userId && conversation.sellerId !== userId) {
      throw new ForbiddenException('Access denied to this conversation');
    }

    return this.prisma.message.findMany({
      where: { conversationId },
      include: {
        sender: {
          select: { id: true, firstName: true, lastName: true, image: true },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  async sendMessage(
    userId: string,
    conversationId: string,
    content?: string,
    files?: Express.Multer.File[],
  ) {
    const conversation = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
    });
    if (!conversation) throw new NotFoundException('Conversation not found');
    if (conversation.buyerId !== userId && conversation.sellerId !== userId) {
      throw new ForbiddenException('Access denied to this conversation');
    }

    const trimmed = (content || '').trim();
    const validFiles = (files || []).filter((f) => f?.buffer);
    if (!trimmed && validFiles.length === 0) {
      throw new BadRequestException('Message content or attachment required');
    }

    let attachmentUrls: string[] = [];
    if (validFiles.length > 0) {
      const uploaded = await Promise.all(
        validFiles.map((file) =>
          fileUpload.uploadToCloudinary(file, {
            folder: 'ovanoa/chat',
            maxWidth: 1200,
            maxHeight: 1200,
          }),
        ),
      );
      attachmentUrls = uploaded.map((u) => u.url);
    }

    const [message] = await this.prisma.$transaction([
      this.prisma.message.create({
        data: {
          conversationId,
          senderId: userId,
          content: trimmed,
          attachments: attachmentUrls,
        },
        include: {
          sender: {
            select: { id: true, firstName: true, lastName: true, image: true },
          },
        },
      }),
      this.prisma.conversation.update({
        where: { id: conversationId },
        data: { lastMessageAt: new Date() },
      }),
    ]);

    const recipientId =
      conversation.buyerId === userId
        ? conversation.sellerId
        : conversation.buyerId;

    await this.prisma.notification.create({
      data: {
        userId: recipientId,
        type: NotificationType.new_message,
        title: 'New Message',
        message: trimmed
          ? trimmed.slice(0, 80)
          : 'Sent an image attachment',
        link:
          recipientId === conversation.sellerId
            ? `/seller/messages?conversationId=${conversationId}`
            : `/messages?conversationId=${conversationId}`,
      },
    });

    const [totalSentByUser, existingRatingCount, senderUser] =
      await Promise.all([
        this.prisma.message.count({ where: { senderId: userId } }),
        this.prisma.websiteRating.count({ where: { userId } }),
        this.prisma.user.findUnique({
          where: { id: userId },
          select: { nextRatingPromptAt: true },
        }),
      ]);

    const threshold = senderUser?.nextRatingPromptAt ?? 5;
    const shouldPromptRating =
      existingRatingCount === 0 && totalSentByUser >= threshold;

    return {
      message,
      shouldPromptRating,
    };
  }

  async markRead(userId: string, conversationId: string) {
    const conversation = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
    });
    if (!conversation) throw new NotFoundException('Conversation not found');
    if (conversation.buyerId !== userId && conversation.sellerId !== userId) {
      throw new ForbiddenException('Access denied to this conversation');
    }

    const result = await this.prisma.message.updateMany({
      where: {
        conversationId,
        senderId: { not: userId },
        isRead: false,
      },
      data: { isRead: true },
    });

    return { updatedCount: result.count };
  }
}
