import { Component } from '@angular/core';
import { FormBuilder, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { TailoringService } from '../../../services/tailoring.service';
import { AuthService } from '../../../services/auth.service';
import { ToastService } from '../../../services/toast.service';
import { PaymentSequence, PaymentStatus, PaymentType } from '../../../enums/permission.enum';
import { finalize } from 'rxjs';
import { CommonModule } from '@angular/common';
import { DateUtcPipe } from '../../../shared/pipes/date-utc.pipe';
import { MasterService } from '../../../services/master.service';

@Component({
  selector: 'app-billing-payment',
  imports: [CommonModule,ReactiveFormsModule],
  providers: [DateUtcPipe],
  templateUrl: './billing-payment.component.html',
  styleUrl: './billing-payment.component.scss'
})
export class BillingPaymentComponent {
  measurementId!: number;
  companyId!: number;

  measurement: any = null;
  billingForm!: FormGroup;
  PaymentType = PaymentType;

  isLoading = false;
  
  // Payment workflow state
  isSaving = false;
  showPayment2 = false;

  hasAdvancePayment = false;
  hasBalancePayment = false;

  // Prevent duplicate submissions
  private paymentSubmissionInProgress = false;
  accounts: any[] = [];
  bankAccounts: any[] = [];
  sourceAccounts: any[] = [];
  cashInHandAccount: any;

  private readonly cashDenominations = [
  { field: 'notes2000', value: 2000 },
  { field: 'notes1000', value: 1000 },
  { field: 'notes500', value: 500 },
  { field: 'notes200', value: 200 },
  { field: 'notes100', value: 100 },
  { field: 'notes50', value: 50 },
  { field: 'notes20', value: 20 },
  { field: 'notes10', value: 10 },
  { field: 'notes5', value: 5 }
];

  constructor(
    private fb: FormBuilder,
    private route: ActivatedRoute,
    private router: Router,
    private dateUtcPipe: DateUtcPipe,
    private masterService: MasterService,
    private tailoringService: TailoringService,
    private authService: AuthService,
    private toastService: ToastService
  ) {

    const authData = this.authService.getUserAuthData();
    this.companyId = authData?.client?.clientId;
  }

  ngOnInit(): void {

    this.billingForm = this.fb.group({
      totalQuantity: [{ value: 0, disabled: true }],
      totalAmount: [null, Validators.min(0)],
      discountAmount: [null, Validators.min(0)],
      netAmount: [{ value: null, disabled: true }],

      payment1: this.createPaymentGroup(),
      payment2: this.createPaymentGroup(),

      totalPaidAmount: [{ value: 0, disabled: true }],
      balanceAmount: [{ value: 0, disabled: true }],

      paymentStatus: [PaymentStatus.Pending],
      isActive: [true],
      createdBy: [{ value: null, disabled: true }]
    });

    this.initializeBillingSubscriptions();
    const id = Number(this.route.snapshot.paramMap.get('id'));

    if (!Number.isInteger(id) || id <= 0) {
      this.toastService.error('Invalid measurement ID.');
      this.router.navigate(['/measurement']);
      return;
    }

    if (!this.companyId || this.companyId <= 0) {
      this.toastService.error('Invalid company information.');
      this.router.navigate(['/measurement']);
      return;
    }
    this.getAccountsByCompanyId();

  this.measurementId = id;
  this.getMeasurementById();      }
  private initializeBillingSubscriptions(): void {

  this.billingForm.get('totalAmount')?.valueChanges
    .subscribe(() => {
      this.calculateSummary();
      this.updatePaymentStatus();
    });

  this.billingForm.get('discountAmount')?.valueChanges
    .subscribe(() => {
      this.calculateSummary();
      this.updatePaymentStatus();
    });
  this.onPaymentTypeChange(this.payment1);
  this.onPaymentTypeChange(this.payment2);
  }

  getAccountsByCompanyId(): void {
  this.masterService
    .getAccountsByCompanyId(this.companyId)
    .subscribe({
      next: (res: any[]) => {
        this.accounts = res || [];
        // Cash In Hand Account
        this.cashInHandAccount = this.accounts.find(acc => acc.accountCode === 'CIH');

        // Bank Accounts (BNK Group)
        this.bankAccounts = this.accounts
          .filter(acc => acc.accountGroupCode === 'BNK')
          .sort((a, b) =>Number(b.isDefault) - Number(a.isDefault));

        // Source Accounts
        this.sourceAccounts = this.accounts.filter(
          acc => acc.accountGroupCode === 'SRC'
        );

        // Apply payment modes after accounts are loaded
        this.onPaymentTypeChange(this.payment1);
        this.onPaymentTypeChange(this.payment2);

      },

      error: (error: any) => {

        this.toastService.error(
          error?.error?.message || 'Unable to load accounts.'
        );

      }

    });
  }

  get payment1(): FormGroup {
    return this.billingForm.get('payment1') as FormGroup;
  }

  get payment2(): FormGroup {
    return this.billingForm.get('payment2') as FormGroup;
  }

  private createPaymentGroup(): FormGroup {
    return this.fb.group({
        id: [0],
        amount: [null, [Validators.required, Validators.min(0)]],
        paymentType: [PaymentType.Cash],
        sourceAccountId: ['', Validators.required],
        chequeNumber: [''],
        notes2000: new FormControl<number | null>(null),
        notes1000: new FormControl<number | null>(null),
        notes500: new FormControl<number | null>(null),
        notes200: new FormControl<number | null>(null),
        notes100: new FormControl<number | null>(null),
        notes50: new FormControl<number | null>(null),
        notes20: new FormControl<number | null>(null),
        notes10: new FormControl<number | null>(null),
        notes5: new FormControl<number | null>(null),
        coins: new FormControl<number | null>(null)
    });
  }
    
 // BASIC AMOUNTS
  getTotalAmount(): number {
    return Number(this.billingForm.get('totalAmount')?.value) || 0;
  }

  getDiscountAmount(): number {
    return Number(this.billingForm.get('discountAmount')?.value) || 0;
  }

  getNetAmount(): number {
  const total = Number(this.billingForm.get('totalAmount')?.value) || 0;
  const discount = Number(this.billingForm.get('discountAmount')?.value) || 0;

  return Math.max(total - discount, 0);
  }
  // PAYMENT TOTAL
  getTotalPaymentAmount(): number {
   return this.getPayment1Amount() + this.getPayment2Amount();
  }

  getPaymentTotal(): number {
    return this.getTotalPaymentAmount();
  }
    // PAYMENT 1
  getPayment1Amount(): number {
    return Number(this.payment1?.get('amount')?.value) || 0;
  }

  // PAYMENT 2
  getPayment2Amount(): number {
    return Number(this.payment2?.get('amount')?.value) || 0;
  }
  private updatePaymentStatus(): void {

    const net = this.getNetAmount();

    const paid = this.getTotalPaymentAmount();

    let status = PaymentStatus.Pending;

    if (paid >= net && net > 0) {

      status = PaymentStatus.Paid;

    } else if (paid > 0) {

      status = PaymentStatus.Partial;

    }

    this.billingForm.patchValue({

      paymentStatus: status

    }, { emitEvent: false });

  }  
  
  private emptyIfZero(value: any): number | null {
    if (value === null || value === undefined || value === '') {
    return null;
  }

  const num = Number(value);
  return num === 0 ? null : num;
}

  getMeasurementById(): void {
    if (!this.measurementId || this.measurementId <= 0) {
      this.toastService.error('Invalid measurement ID.');
      this.router.navigate(['/measurement']);
      return;
    }

    this.isLoading = true;

    this.tailoringService
      .getPaymentsByMeasurementId(this.measurementId, this.companyId)
      .pipe(finalize(() => this.isLoading = false))
      .subscribe({

        next: (data: any) => {

          console.log('Measurement data:', data);

          // Validate measurement ID
          if (
            !data ||
            Number(data.measurementId) !== Number(this.measurementId)
          ) {
            this.toastService.error('Measurement not found.');
            this.router.navigate(['/measurement']);
            return;
          }

          this.measurement = data;

        // Get payment records
        const payments = Array.isArray(data.payments)
        ? data.payments
        : [];

      const advance = payments.find((p: any) =>String(p.paymentSequence).toLowerCase().trim() === 'advance');
      const balance = payments.find((p: any) =>String(p.paymentSequence).toLowerCase().trim() === 'balance');

      this.hasAdvancePayment = !!advance || data.isAdvancePaid === true;
      this.hasBalancePayment = !!balance || data.isBalancePaid === true;
      this.showPayment2 = this.hasAdvancePayment;
      this.billingForm.patchValue({
        totalQuantity: this.emptyIfZero(data.totalQuantity),
        totalAmount: this.emptyIfZero(data.totalAmount),
        discountAmount: this.emptyIfZero(data.discountAmount),
        payment1: this.mapPaymentToForm(advance),
        payment2: this.mapPaymentToForm(balance)

      }, { emitEvent: false });
      this.applyPaymentWorkflow();
      this.calculateSummary();
      this.updatePaymentStatus();           
        },
        error: (error: any) => {
          this.toastService.error(error?.error?.message || 'Unable to load measurement.');
          this.router.navigate(['/measurement']);
        }
      });
  }
  
  private mapPaymentToForm(payment: any): any {
  if (!payment) {
  return {
    id: 0,
    amount: null,
    paymentType: PaymentType.Cash,
    chequeNumber: '',
    sourceAccountId: '',
    notes2000: null,
    notes1000: null,
    notes500: null,
    notes200: null,
    notes100: null,
    notes50: null,
    notes20: null,
    notes10: null,
    notes5: null,
    coins: null
  };
}

  let paymentType = PaymentType.Cash;

  if (String(payment.paymentType).toLowerCase() === 'bank') {
    paymentType = PaymentType.Bank;
  }

  return {
    id: payment.id ?? 0,

    amount: this.emptyIfZero(payment.amount),

    sourceAccountId: payment.sourceAccountId ?? '',
    chequeNumber: payment.chequeNumber ?? '',

    notes2000: this.emptyIfZero(payment.notes2000),
    notes1000: this.emptyIfZero(payment.notes1000),
    notes500: this.emptyIfZero(payment.notes500),
    notes200: this.emptyIfZero(payment.notes200),
    notes100: this.emptyIfZero(payment.notes100),
    notes50: this.emptyIfZero(payment.notes50),
    notes20: this.emptyIfZero(payment.notes20),
    notes10: this.emptyIfZero(payment.notes10),
    notes5: this.emptyIfZero(payment.notes5),
    coins: this.emptyIfZero(payment.coins)
  };
  }

  private applyPaymentWorkflow(): void {

      if (this.hasAdvancePayment) {
          this.payment1.disable({ emitEvent: false });
      } else {
          this.payment1.enable({ emitEvent: false });
      }

      if (this.hasAdvancePayment && !this.hasBalancePayment) {
          this.payment2.enable({ emitEvent: false });
      } else {
          this.payment2.disable({ emitEvent: false });
      }

      this.showPayment2 = this.hasAdvancePayment;

      this.onPaymentTypeChange(this.payment1);
      this.onPaymentTypeChange(this.payment2);

  }
  
  private canAddAdvancePayment(): boolean {

    if (!this.measurementId || this.measurementId <= 0) {
      this.toastService.error('Valid measurement ID is required.');
      return false;
    }

    if (!this.measurement) {
      this.toastService.error('Measurement not loaded.');
      return false;
    }

    if (this.hasAdvancePayment) {
      this.toastService.error('Advance payment already exists.');
      return false;
    }

    return true;
  }

  private canAddBalancePayment(): boolean {
    if (!this.measurementId || this.measurementId <= 0) {
      this.toastService.error('Valid measurement ID is required.');
      return false;
    }

    if (!this.measurement) {
      this.toastService.error('Measurement not loaded.');
      return false;
    }

    if (!this.hasAdvancePayment) {
      this.toastService.error(
        'Please save Advance payment before Balance payment.'
      );
      return false;
    }

    if (this.hasBalancePayment) {
      this.toastService.error('Balance payment already exists.');
      return false;
    }

    return true;
  }  

  getRemainingAfterPayment1(): number {

    const net = this.getNetAmount();

    const advance = this.getPayment1Amount();

    return Math.max(
      Math.round((net - advance) * 100) / 100,
      0
    );
  }

  getFinalBalanceAmount(): number {

    const netAmount = this.getNetAmount();
    const totalPaid = this.getTotalPaymentAmount();

    return Math.max(
      Math.round((netAmount - totalPaid) * 100) / 100,
      0
    );
  }

  isPayment1AmountExceeded(): boolean {
    return this.getPayment1Amount() > this.getNetAmount();
  }

  isPayment2AmountExceeded(): boolean {
    return this.getPayment2Amount() > this.getRemainingAfterPayment1();
  }

  isPaymentTotalExceeded(): boolean {
    return this.getTotalPaymentAmount() > this.getNetAmount();
  }

  onPayment1AmountChange(): void {
    this.calculateSummary();
    this.updatePaymentStatus();
  }

  onPayment2AmountChange(): void {
    this.calculateSummary();
    this.updatePaymentStatus();
  } 

  calculateSummary(): void {

    const totalValue = this.billingForm.get('totalAmount')?.value;

    if (totalValue === null || totalValue === '') {

      this.billingForm.patchValue({
        netAmount: null,
        totalPaidAmount: 0,
        balanceAmount: 0
      }, { emitEvent: false });

      return;
    }

    const net = this.getNetAmount();

    const paid = this.getTotalPaymentAmount();

    const balance = Math.max(
      Math.round((net - paid) * 100) / 100,
      0
    );

    this.billingForm.patchValue({

      netAmount: net,

      totalPaidAmount: paid,

      balanceAmount: balance

    }, { emitEvent: false });
  }

  onPaymentCompleted(): void {
    // Refresh actual payment records after successful payment.
    this.getMeasurementById();
  }

  // Generic notes total calculation
  getCashNotesTotal(payment: FormGroup): number {

    if (!payment || Number(payment.get('paymentType')?.value) !== PaymentType.Cash) {
      return 0;
    }

    const notesTotal = this.cashDenominations.reduce(
      (total, item) => {
        const count = Number(payment.get(item.field)?.value) || 0;
        return total + (count * item.value);},0);
    const coins = Number(payment.get('coins')?.value) || 0;
    return notesTotal + coins;
  }

  // Generic notes count calculation
  getCashNotesCount(payment: FormGroup): number {
    if (!payment) {
      return 0;
    }

    return this.cashDenominations.reduce(
      (total, item) => {
        return total + (Number(payment.get(item.field)?.value) || 0);
      },0) + (Number(payment.get('coins')?.value) || 0);
  }

  // Generic cash mismatch validation
  isCashMismatch(payment: FormGroup): boolean {

    if (!payment) {
      return false;
    }

    // Ignore cash validation for Bank payment.
    if (Number(payment.get('paymentType')?.value) !== PaymentType.Cash) {
      return false;
    }

    const amount = Number(payment.get('amount')?.value) || 0;

    const cashTotal = this.getCashNotesTotal(payment);

    return Math.round(amount * 100) !== Math.round(cashTotal * 100);
  }

  private readonly cashNoteControls = [
    'notes2000',
    'notes1000',
    'notes500',
    'notes200',
    'notes100',
    'notes50',
    'notes20',
    'notes10',
    'notes5',
    'coins'
  ];

  isPayment2CashMismatch(): boolean {
    return this.isCashMismatch(this.payment2);
  }

  onPaymentTypeChange(payment: FormGroup): void {

    const paymentType = Number(
      payment.get('paymentType')?.value
    );

    const isCash = paymentType === PaymentType.Cash;

    const sourceAccountControl = payment.get('sourceAccountId');
    const chequeControl = payment.get('chequeNumber');

    // Cash denomination controls
    this.cashNoteControls.forEach(controlName => {

      const control = payment.get(controlName);

      if (isCash) {
        control?.enable({ emitEvent: false });
      } else {
        control?.disable({ emitEvent: false });
      }

    });

    if (isCash) {

      // Cash -> Cash In Hand
      sourceAccountControl?.setValue(
        this.cashInHandAccount?.id || '',
        { emitEvent: false }
      );

      sourceAccountControl?.clearValidators();

      // Cheque number not required for Cash
      chequeControl?.clearValidators();

    } else if (paymentType === PaymentType.Bank) {

      // Bank -> Bank Account
      sourceAccountControl?.setValidators([
        Validators.required
      ]);

      const selectedBank = this.bankAccounts.find(
        acc =>
          Number(acc.id) ===
          Number(sourceAccountControl?.value)
      ) || this.bankAccounts.find(
        acc => acc.isDefault === true
      ) || this.bankAccounts[0];

      sourceAccountControl?.setValue(
        selectedBank?.id || '',
        { emitEvent: false }
      );

      // Cheque number required for Bank
      chequeControl?.setValidators([
        Validators.required,
        Validators.maxLength(20)
      ]);

    }

    sourceAccountControl?.updateValueAndValidity({
      emitEvent: false
    });

    chequeControl?.updateValueAndValidity({
      emitEvent: false
    });

  }

  onPayment1TypeChange(): void {
      this.onPaymentTypeChange(this.payment1);
  }

  onPayment2TypeChange(): void {
      this.onPaymentTypeChange(this.payment2);
  }

  isPayment1Cash(): boolean {
    return Number(this.payment1.get('paymentType')?.value) === PaymentType.Cash;
  }

  isPayment2Cash(): boolean {
    return Number(this.payment2.get('paymentType')?.value) === PaymentType.Cash;
  }

  isPayment1Bank(): boolean {
      return Number(
          this.payment1.get('paymentType')?.value
      ) === PaymentType.Bank;
  }

  isPayment2Bank(): boolean {
      return Number(
          this.payment2.get('paymentType')?.value
      ) === PaymentType.Bank;
  }

  getPayment1NotesTotal(): number {
    return this.getCashNotesTotal(this.payment1);
  }

  getPayment2NotesTotal(): number {
    return this.getCashNotesTotal(this.payment2);
  }

  private createPaymentPayload(payment: FormGroup, paymentSequence: PaymentSequence): any {
      const raw = payment.getRawValue();
      return {
          id: raw.id || 0,
          measurementId: this.measurementId,
          companyId: this.companyId,
          paymentSequence: paymentSequence,
          amount: Number(raw.amount),
          paymentType: Number(raw.paymentType),
          // Both Cash and Bank use sourceAccountId
          sourceAccountId: Number(raw.sourceAccountId),
          chequeNumber: raw.chequeNumber || null,
          notes2000: Number(raw.notes2000) || 0,
          notes1000: Number(raw.notes1000) || 0,
          notes500: Number(raw.notes500) || 0,
          notes200: Number(raw.notes200) || 0,
          notes100: Number(raw.notes100) || 0,
          notes50: Number(raw.notes50) || 0,
          notes20: Number(raw.notes20) || 0,
          notes10: Number(raw.notes10) || 0,
          notes5: Number(raw.notes5) || 0,
          coins: Number(raw.coins) || 0
      };

  }

  onPayment1Submit(): void {
    if (!this.canAddAdvancePayment()) {
      return;
    }

    if (this.isSaving || this.paymentSubmissionInProgress) {
      return;
    }

    if (this.payment1.invalid) {
      this.payment1.markAllAsTouched();
      return;
    }

    if (this.getPayment1Amount() <= 0) {
      this.toastService.error('Advance amount must be greater than zero.');
      return;
    }

    if (this.isPayment1AmountExceeded()) {
      this.toastService.error('Advance cannot exceed Net Amount.');
      return;
    }

    if (this.isCashMismatch(this.payment1)) {
      this.toastService.error('Cash notes must match Advance amount.');
      return;
    }
    if (this.isPayment1Bank() && !this.payment1.get('chequeNumber')?.value?.trim()) {
      this.toastService.error('Please enter Cheque / UPI Number.');
    return;
  }
    if (isNaN(Number(this.payment1.get('sourceAccountId')?.value)) &&
      this.isPayment1Bank()) {

      this.toastService.error('Please select Source Account.');
      return;
  }

  if (
      this.isPayment1Bank() &&
      !this.payment1.get('sourceAccountId')?.value
  ) {
      this.toastService.error('Please select Source Account.');
      return;
  }

    this.isSaving = true;
    this.paymentSubmissionInProgress = true;  

    const payload = this.createPaymentPayload(this.payment1,PaymentSequence.Advance);
    payload.totalAmount = this.billingForm.get('totalAmount')?.value;
    payload.discountAmount = this.billingForm.get('discountAmount')?.value || 0;
    payload.netAmount = this.billingForm.get('netAmount')?.value || 0;
    this.tailoringService.AddPayment(this.measurementId, payload)
      .pipe(
        finalize(() => {
          this.isSaving = false;
          this.paymentSubmissionInProgress = false;})
      )
      .subscribe({
        next: (response: any) => {
          this.toastService.success('Advance payment saved successfully.');
          this.getMeasurementById();
        },
        error: (error: any) => {
          this.toastService.error(error?.error?.message ||'Unable to save Advance payment.');
        }
      });
  }

  onPayment2Submit(): void {
    if (!this.canAddBalancePayment()) {
      return;
    }

    if (this.isSaving || this.paymentSubmissionInProgress) {
      return;
    }

    if (this.payment2.invalid) {
      this.payment2.markAllAsTouched();
      return;
    }

    if (this.getPayment2Amount() <= 0) {
      this.toastService.error(
        'Balance amount must be greater than zero.'
      );
      return;
    }

    if (this.isPayment2AmountExceeded()) {
      this.toastService.error(
        'Balance payment cannot exceed remaining amount.'
      );
      return;
    }

    if (this.isPaymentTotalExceeded()) {
      this.toastService.error('Total payment cannot exceed Net Amount.');
      return;
    }

    if (this.isCashMismatch(this.payment2)) {
      this.toastService.error('Cash notes must match Balance amount.');
      return;
    }
    if (this.isPayment2Bank() && !this.payment2.get('sourceAccountId')?.value) {
      this.toastService.error('Please select Source Account.');
      return;
  }
  if (
    this.isPayment2Bank() &&
    !this.payment2.get('chequeNumber')?.value?.trim()
  ) {
    this.toastService.error('Please enter Cheque / UPI Number.');
    return;
  }

    this.isSaving = true;
    this.paymentSubmissionInProgress = true;

    const payload = this.createPaymentPayload(this.payment2, PaymentSequence.Balance);
    payload.totalAmount = this.billingForm.get('totalAmount')?.value;
    payload.discountAmount = this.billingForm.get('discountAmount')?.value;
    payload.netAmount = this.billingForm.get('netAmount')?.value;
    this.tailoringService.AddPayment(this.measurementId, payload)
      .pipe(
        finalize(() => {
          this.isSaving = false;
          this.paymentSubmissionInProgress = false;
        })
      )
      .subscribe({
        next: (response: any) => {
          this.toastService.success('Balance payment saved successfully.');
          this.getMeasurementById();
        },
        error: (error: any) => {
          this.toastService.error(error?.error?.message ||'Unable to save Balance payment.');
        }
      });
  } 

  backToMeasurement(): void {    
    if (!this.measurementId) {
      return;
    }

    this.router.navigate([`tailoring/measurement/edit/${this.measurementId}`]);
  }
}
