import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { CustomerDetailsComponent } from '../customer-details/customer-details.component';
import { UpperGarmentComponent } from '../upper-garment/upper-garment.component';
import { TableModule } from 'primeng/table';
import { LowerGarmentComponent } from '../lower-garment/lower-garment.component';
import { finalize } from 'rxjs';
import { ActivatedRoute, Router } from '@angular/router';
import { DateUtcPipe } from '../../../shared/pipes/date-utc.pipe';
import { TailoringService } from '../../../services/tailoring.service';
import { AuthService } from '../../../services/auth.service';
import { ToastService } from '../../../services/toast.service';

@Component({
  selector: 'app-measurement',
  standalone:true,
  providers: [DateUtcPipe],
  imports: [CommonModule,FormsModule, ReactiveFormsModule,TableModule,CustomerDetailsComponent, UpperGarmentComponent, LowerGarmentComponent],
  templateUrl: './measurement.component.html',
  styleUrl: './measurement.component.scss'
})
export class MeasurementComponent {
  companyId: any;
  measurementId: number | null = null;
  currentUserName = '';

  measurementForm!: FormGroup;
  isSaving = false;

  constructor(
    private fb: FormBuilder,
    private tailoringService: TailoringService,
    private authService: AuthService,
    private router: Router,
    private route: ActivatedRoute,
    private toastService: ToastService,
    private dateUtcPipe: DateUtcPipe
  ) {
    const authData = this.authService.getUserAuthData();

    if (authData?.userId) {
      this.companyId = authData.client?.clientId;
      this.currentUserName = authData.client?.userName;
    }
  }

  ngOnInit(): void {
    this.initializeForm();

    const id = this.route.snapshot.paramMap.get('id');

    if (id) {
      this.measurementId = Number(id);
      this.getMeasurementById(this.measurementId, this.companyId);
    }
  }
  initializeForm(): void {
  this.measurementForm = this.fb.group({
    id: [0],
    companyId: [this.companyId],

    customer: this.fb.group({
      mobileNo: ['', Validators.required],
      customerName: ['', Validators.required],
      orderNo: [{ value: '', disabled: true }],
      orderDate: [''],
      deliveryDate: ['', Validators.required]
    }),

    upperGarment: this.fb.group({
      upperGarmentType: ['Shirt'],

      ugLength: [null],
      ugLengthLosing: [null],
      ugShoulder: [null],
      ugShoulderLosing: [null],
      ugChest: [null],
      ugChestLosing: [null],
      ugBelly: [null],
      ugBellyLosing: [null],
      ugHip: [null],
      ugHipLosing: [null],
      ugSleeveLength: [null],
      ugSleeveLengthLosing: [null],
      ugArms: [null],
      ugArmsLosing: [null],
      ugCollar: [null],
      ugCollarLosing: [null],
      ugCuff: [null],
      ugCuffLosing: [null],
      ugThreeFourth: [null],
      ugThreeFourthLosing: [null],

      ugStyle: [''],
      ugFabric: [''],
      ugRemarks: [''],
      ugQuantity: [null],
      ugUnitPrice: [null]
    }),

    lowerGarment: this.fb.group({
      lowerGarmentType: ['Trouser'],

      lgLength: [null],
      lgLengthLosing: [null],
      lgWaist: [null],
      lgWaistLosing: [null],
      lgHip: [null],
      lgHipLosing: [null],
      lgPockland: [null],
      lgPocklandLosing: [null],
      lgThigh: [null],
      lgThighLosing: [null],
      lgKnee: [null],
      lgKneeLosing: [null],
      lgPotree: [null],
      lgPotreeLosing: [null],
      lgBottom: [null],
      lgBottomLosing: [null],
      lgHeight: [null],
      lgHeightLosing: [null],

      lgStyle: [''],
      lgFabric: [''],
      lgRemarks: [''],
      lgQuantity: [null],
      lgUnitPrice: [null]
    }),
  });
}

  get customerGroup(): FormGroup {
    return this.measurementForm.get('customer') as FormGroup;
  }

  get upperGarmentGroup(): FormGroup {
    return this.measurementForm.get('upperGarment') as FormGroup;
  }

  get lowerGarmentGroup(): FormGroup {
    return this.measurementForm.get('lowerGarment') as FormGroup;
  }

  // SAVE MEASUREMENT FIRST
saveMeasurement(): void {
const value = this.measurementForm.getRawValue();
Object.keys(this.measurementForm.controls).forEach(key => {
    const control = this.measurementForm.get(key);
      if (control?.invalid) {
        console.log(key, control.errors);
      }
});
console.log('Measurement Form Value:', value);
  if (this.measurementForm.invalid) {
    this.measurementForm.markAllAsTouched();

    this.toastService.warning(
      'Please enter required measurement details.'
    );
    return;
  }

  if (this.isSaving) {
    return;
  } 

  const payload = this.buildMeasurementPayload();
  this.isSaving = true;
  const request = this.measurementId? this.tailoringService.updateMeasurement(this.measurementId, payload) : this.tailoringService.createMeasurement(payload);
    request.pipe(finalize(() => this.isSaving = false)
    ).subscribe({
    next: (response: any) => {
      this.measurementId = response?.data?.id;
      this.toastService.success('Measurement saved successfully.');

      // Navigate to separate billing page.
      this.router.navigate([`tailoring/billing-payment/${this.measurementId}`]);
    },

    error: (error: any) => {
      this.toastService.error(
        error?.error?.message ||
        'Unable to save measurement.'
      );
    }
  });
}
 
private buildMeasurementPayload(): any {

  const value = this.measurementForm.getRawValue();

  const customer = value.customer;
  const upper = value.upperGarment;
  const lower = value.lowerGarment;

  return {

    id: this.measurementId || 0,
    companyId: this.companyId,

    // Customer Details
    customerName: customer.customerName,
    mobileNo: String(customer.mobileNo ?? ''),
    orderNo: customer.orderNo,

    orderDate: this.dateUtcPipe.transform(new Date(), 'withCurrentTime'),
    deliveryDate: this.dateUtcPipe.transform(customer.deliveryDate, 'withCurrentTime'),

    // Upper Garment
    upperGarmentType: upper.upperGarmentType,

    ugLength: upper.ugLength,
    ugLengthLosing: upper.ugLengthLosing,
    ugShoulder: upper.ugShoulder,
    ugShoulderLosing: upper.ugShoulderLosing,
    ugChest: upper.ugChest,
    ugChestLosing: upper.ugChestLosing,
    ugBelly: upper.ugBelly,
    ugBellyLosing: upper.ugBellyLosing,
    ugHip: upper.ugHip,
    ugHipLosing: upper.ugHipLosing,
    ugSleeveLength: upper.ugSleeveLength,
    ugSleeveLengthLosing: upper.ugSleeveLengthLosing,
    ugArms: upper.ugArms,
    ugArmsLosing: upper.ugArmsLosing,
    ugCollar: upper.ugCollar,
    ugCollarLosing: upper.ugCollarLosing,
    ugCuff: upper.ugCuff,
    ugCuffLosing: upper.ugCuffLosing,
    ugThreeFourth: upper.ugThreeFourth,
    ugThreeFourthLosing: upper.ugThreeFourthLosing,

    ugStyle: upper.ugStyle,
    ugFabric: upper.ugFabric,
    ugRemarks: upper.ugRemarks,
    ugQuantity: upper.ugQuantity,
    ugUnitPrice: upper.ugUnitPrice,

    // Lower Garment
    lowerGarmentType: lower.lowerGarmentType,

    lgLength: lower.lgLength,
    lgLengthLosing: lower.lgLengthLosing,
    lgWaist: lower.lgWaist,
    lgWaistLosing: lower.lgWaistLosing,
    lgHip: lower.lgHip,
    lgHipLosing: lower.lgHipLosing,
    lgPockland: lower.lgPockland,
    lgPocklandLosing: lower.lgPocklandLosing,
    lgThigh: lower.lgThigh,
    lgThighLosing: lower.lgThighLosing,
    lgKnee: lower.lgKnee,
    lgKneeLosing: lower.lgKneeLosing,
    lgPotree: lower.lgPotree,
    lgPotreeLosing: lower.lgPotreeLosing,
    lgBottom: lower.lgBottom,
    lgBottomLosing: lower.lgBottomLosing,
    lgHeight: lower.lgHeight,
    lgHeightLosing: lower.lgHeightLosing,

    lgStyle: lower.lgStyle,
    lgFabric: lower.lgFabric,
    lgRemarks: lower.lgRemarks,
    lgQuantity: lower.lgQuantity,
    lgUnitPrice: lower.lgUnitPrice,
    createdBy: this.currentUserName
  };
}
  // Keep your existing getMeasurementById() here.
  getMeasurementById(id: any, companyId: number): void {
  this.tailoringService.getMeasurementById(id, companyId)
    .subscribe({
      next: (data: any) => {                
        this.measurementForm.patchValue({
          id: data.id,
          customer: {
            mobileNo: data.mobileNo,
            customerName: data.customerName,
            orderNo: data.orderNo,
            orderDate: data.orderDate,
            deliveryDate: this.dateUtcPipe.transform(data.deliveryDate, 'input')
          },
          upperGarment: {
            ugLength: data.ugLength,
            ugLengthLosing: data.ugLengthLosing,
            ugShoulder: data.ugShoulder,
            ugShoulderLosing: data.ugShoulderLosing,
            ugChest: data.ugChest,
            ugChestLosing: data.ugChestLosing,
            ugBelly: data.ugBelly,
            ugBellyLosing: data.ugBellyLosing,
            ugHip: data.ugHip,
            ugHipLosing: data.ugHipLosing,
            ugSleeveLength: data.ugSleeveLength,
            ugSleeveLengthLosing: data.ugSleeveLengthLosing,
            ugArms: data.ugArms,
            ugArmsLosing: data.ugArmsLosing,
            ugCollar: data.ugCollar,
            ugCollarLosing: data.ugCollarLosing,
            ugCuff: data.ugCuff,
            ugCuffLosing: data.ugCuffLosing,
            ugThreeFourth: data.ugThreeFourth,
            ugThreeFourthLosing: data.ugThreeFourthLosing,
            ugStyle: data.ugStyle,
            ugFabric: data.ugFabric,
            ugRemarks: data.ugRemarks,
            ugQuantity: data.ugQuantity,
            ugUnitPrice: data.ugUnitPrice
          },
          lowerGarment: {
            lgLength: data.lgLength,
            lgLengthLosing: data.lgLengthLosing,
            lgWaist: data.lgWaist,
            lgWaistLosing: data.lgWaistLosing,
            lgHip: data.lgHip,
            lgHipLosing: data.lgHipLosing,
            lgPockland: data.lgPockland,
            lgPocklandLosing: data.lgPocklandLosing,
            lgThigh: data.lgThigh,
            lgThighLosing: data.lgThighLosing,
            lgKnee: data.lgKnee,
            lgKneeLosing: data.lgKneeLosing,
            lgPotree: data.lgPotree,
            lgPotreeLosing: data.lgPotreeLosing,
            lgBottom: data.lgBottom,
            lgBottomLosing: data.lgBottomLosing,
            lgHeight: data.lgHeight,
            lgHeightLosing: data.lgHeightLosing,
            lgStyle: data.lgStyle,
            lgFabric: data.lgFabric,
            lgRemarks: data.lgRemarks,
            lgQuantity: data.lgQuantity,
            lgUnitPrice: data.lgUnitPrice
          }
        });       
      },
      error: (error: any) => {
        this.toastService.error(error?.error?.message || 'Unable to load measurement.');
      }
    });
  } 
  // Keep your existing date conversion and payment mapping.
goToBilling(): void {
  if (!this.measurementId) {
    return;
  }
  this.router.navigate([`tailoring/billing-payment/${this.measurementId}`]);
}
}
