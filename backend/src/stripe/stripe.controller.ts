import {
  Controller,
  Post,
  Get,
  Put,
  Delete,
  Body,
  Param,
  Headers,
  RawBodyRequest,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { Request } from 'express';
import { StripeService } from './stripe.service';
import { StripeWebhookService } from './stripe-webhook.service';
import { CreateCustomerDto, CreateSubscriptionDto, AttachPaymentMethodDto } from './dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { GetUser } from '../auth/decorators/get-user.decorator';
import { User } from '../users/entities/user.entity';

@Controller('stripe')
export class StripeController {
  constructor(
    private readonly stripeService: StripeService,
    private readonly stripeWebhookService: StripeWebhookService,
  ) {}

  @Post('customers')
  @UseGuards(JwtAuthGuard)
  async createCustomer(
    @GetUser() user: User,
    @Body() createCustomerDto: CreateCustomerDto,
  ) {
    return await this.stripeService.createCustomer(user.id, createCustomerDto);
  }

  @Get('customers/me')
  @UseGuards(JwtAuthGuard)
  async getMyCustomer(@GetUser() user: User) {
    return await this.stripeService.getCustomer(user.id);
  }

  @Post('payment-methods/attach')
  @UseGuards(JwtAuthGuard)
  async attachPaymentMethod(@Body() attachPaymentMethodDto: AttachPaymentMethodDto) {
    return await this.stripeService.attachPaymentMethod(attachPaymentMethodDto);
  }

  @Delete('payment-methods/:paymentMethodId')
  @UseGuards(JwtAuthGuard)
  async detachPaymentMethod(@Param('paymentMethodId') paymentMethodId: string) {
    await this.stripeService.detachPaymentMethod(paymentMethodId);
    return { success: true };
  }

  @Get('payment-methods')
  @UseGuards(JwtAuthGuard)
  async getPaymentMethods(@GetUser() user: any) {
    console.log('=== GET PAYMENT METHODS ===');
    console.log('User object:', user);
    const userId = user.userId || user.id;
    console.log('User ID:', userId);

    const customer = await this.stripeService.getCustomer(userId);
    console.log('Customer found:', !!customer);
    console.log('Customer ID:', customer?.id);
    console.log('Payment methods:', customer?.paymentMethods);
    console.log('Payment methods count:', customer?.paymentMethods?.length || 0);

    if (!customer || !customer.paymentMethods) {
      console.log('Returning empty array - no customer or payment methods');
      return [];
    }

    // Return the payment methods with card details
    const result = customer.paymentMethods.map(pm => ({
      id: pm.id,
      type: pm.type,
      brand: pm.cardBrand,
      last4: pm.cardLast4,
      exp_month: pm.cardExpMonth,
      exp_year: pm.cardExpYear,
      created: pm.createdAt,
    }));

    console.log('Returning payment methods:', result);
    return result;
  }

  @Post('subscriptions')
  async createSubscription(
    @GetUser() user: User,
    @Body() createSubscriptionDto: CreateSubscriptionDto,
  ) {
    const dto = { ...createSubscriptionDto, userId: user.id };
    return await this.stripeService.createSubscription(dto);
  }

  @Put('subscriptions/:subscriptionId')
  async updateSubscription(
    @Param('subscriptionId') subscriptionId: string,
    @Body('priceId') priceId: string,
  ) {
    return await this.stripeService.updateSubscription(subscriptionId, priceId);
  }

  @Delete('subscriptions/:subscriptionId')
  async cancelSubscription(
    @Param('subscriptionId') subscriptionId: string,
    @Body('immediately') immediately?: boolean,
  ) {
    return await this.stripeService.cancelSubscription(subscriptionId, immediately);
  }

  @Put('subscriptions/:subscriptionId/reactivate')
  async reactivateSubscription(@Param('subscriptionId') subscriptionId: string) {
    return await this.stripeService.reactivateSubscription(subscriptionId);
  }

  @Get('subscriptions')
  async getMySubscriptions(@GetUser() user: User) {
    return await this.stripeService.getCustomerSubscriptions(user.id);
  }

  @Get('subscriptions/:subscriptionId')
  async getSubscription(@Param('subscriptionId') subscriptionId: string) {
    return await this.stripeService.getSubscription(subscriptionId);
  }

  @Post('payment-intents')
  async createPaymentIntent(
    @GetUser() user: User,
    @Body() body: { amount: number; currency?: string; metadata?: Record<string, any> },
  ) {
    const customer = await this.stripeService.getCustomer(user.id);
    return await this.stripeService.createPaymentIntent(
      body.amount,
      body.currency,
      customer?.id,
      body.metadata,
    );
  }

  @Post('payment-intents/:paymentIntentId/confirm')
  async confirmPaymentIntent(
    @Param('paymentIntentId') paymentIntentId: string,
    @Body('paymentMethodId') paymentMethodId?: string,
  ) {
    return await this.stripeService.confirmPaymentIntent(paymentIntentId, paymentMethodId);
  }

  @Get('payment-intents/:paymentIntentId')
  async getPaymentIntent(@Param('paymentIntentId') paymentIntentId: string) {
    return await this.stripeService.retrievePaymentIntent(paymentIntentId);
  }

  @Post('setup-intents')
  @UseGuards(JwtAuthGuard)
  async createSetupIntent(@GetUser() user: User) {
    const customer = await this.stripeService.getOrCreateCustomer(user.id);
    return await this.stripeService.createSetupIntent(customer.id);
  }

  @Post('checkout-sessions')
  @UseGuards(JwtAuthGuard)
  async createCheckoutSession(
    @GetUser() user: any,
    @Body() body: {
      priceId: string;
      successUrl: string;
      cancelUrl: string;
      billingCycle?: 'monthly' | 'yearly';
      metadata?: Record<string, any>;
    },
  ) {
    console.log('=== CHECKOUT SESSION START ===');
    console.log('User object:', user);
    console.log('User ID:', user.userId);
    console.log('Price ID:', body.priceId);
    console.log('Billing Cycle:', body.billingCycle);
    console.log('Metadata:', body.metadata);

    const session = await this.stripeService.createCheckoutSession({
      userId: user.userId,
      priceId: body.priceId,
      successUrl: body.successUrl,
      cancelUrl: body.cancelUrl,
      billingCycle: body.billingCycle,
      metadata: body.metadata,
    });

    console.log('Checkout session created:', session.id);
    console.log('Checkout URL:', session.url);
    console.log('=== CHECKOUT SESSION END ===');

    return {
      id: session.id,
      url: session.url,
    };
  }

  @Post('billing-portal')
  @UseGuards(JwtAuthGuard)
  async createBillingPortalSession(
    @GetUser() user: User,
    @Body() body: { returnUrl: string },
  ) {
    console.log('=== BILLING PORTAL CONTROLLER ===');
    console.log('Authenticated user:', {
      id: user.id,
      email: user.email,
      name: user.name,
    });

    const url = await this.stripeService.createBillingPortalSession(
      user.id,
      body.returnUrl || process.env.FRONTEND_URL || 'http://localhost:3000/billing',
    );

    return { url };
  }

  @Post('webhooks')
  @HttpCode(HttpStatus.OK)
  async handleWebhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('stripe-signature') signature: string,
  ) {
    // The raw body might be in req.body (as Buffer) or req.rawBody
    const rawBody = req.body || req.rawBody;
    const payload = Buffer.isBuffer(rawBody) ? rawBody.toString() : (rawBody || '');

    console.log('Raw body type:', typeof rawBody, Buffer.isBuffer(rawBody) ? 'Buffer' : 'Not Buffer');
    console.log('Payload length:', payload.length);

    const event = await this.stripeService.verifyWebhookSignature(payload, signature);

    await this.stripeWebhookService.handleWebhookEvent(event);

    return { received: true };
  }
}