import { CommonModule } from '@angular/common';
import { IconDirective } from '@coreui/icons-angular';
import { TableModule } from 'primeng/table';
import { Component } from '@angular/core';
import { AuthService } from '../../../services/auth.service';
import { Router } from '@angular/router';
import { TailoringService } from '../../../services/tailoring.service';
import { DateUtcPipe } from '../../../shared/pipes/date-utc.pipe';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-customer-orders',
  providers: [DateUtcPipe],
  imports: [CommonModule,FormsModule,IconDirective,TableModule],
  templateUrl: './customer-orders.component.html',
  styleUrl: './customer-orders.component.scss'
})
export class CustomerOrdersComponent {
  companyId: any;
  customerOrders: any[] = [];
  
  // Search filters
  searchFilters: any = {
    customerName: '',
    mobileNo: '',
    orderNo: '',
    deliveryDate: null,
    fromDate: null,
    toDate: null,
    paymentPaidStatus: null
  };
  
  loading = false;

  paymentStatusOptions = [
    { label: 'Partial Paid / Not Paid', value: 1 },
    { label: 'Full Paid', value: 2 }
  ];

  constructor(
    private tailoringService: TailoringService,
    private authService: AuthService,
    private router: Router,
    private dateUtcPipe: DateUtcPipe
  ) {
    const authData = this.authService.getUserAuthData();
    if (authData?.userId) {
      this.companyId = authData.client?.clientId;
    }
  }

  ngOnInit(): void {
    this.searchCustomerOrders();   
  }

  // Search customer orders
  searchCustomerOrders(): void {

    const request: any = {
      companyId: Number(this.companyId),
      customerName: this.searchFilters.customerName?.trim() || null,
      mobileNo: this.searchFilters.mobileNo?.trim() || null,
      orderNo: this.searchFilters.orderNo?.trim() || null,      
      deliveryDate: this.dateUtcPipe.transform(this.searchFilters.deliveryDate,'withCurrentTime') || null,
      fromDate: this.dateUtcPipe.transform(this.searchFilters.fromDate,'withCurrentTime') || null,
      toDate: this.dateUtcPipe.transform(this.searchFilters.toDate,'withCurrentTime') || null,
      paymentPaidStatus: this.searchFilters.paymentPaidStatus
    };

    this.loading = true;

    this.tailoringService.searchCustomerOrders(request)
      .subscribe({
        next: (res: any) => {
          this.customerOrders = res.data || [];
          this.loading = false;
        },
        error: (err: any) => {
          console.error('Error searching customer orders', err);
          this.customerOrders = [];
          this.loading = false;
        }
      });
  }
  
  // Reset filters
  resetSearch(): void {

    this.searchFilters = {
      customerName: '',
      mobileNo: '',
      orderNo: '',
      deliveryDate: null,
      fromDate: null,
      toDate: null,
      paymentPaidStatus: null
    };

    this.searchCustomerOrders();
  }
  onAddNewOrder() {
    this.router.navigate(['tailoring/measurement/add']);
  }

  onEdit(id: number) {
    this.router.navigate([`tailoring/measurement/edit/${id}`]);
  }
}
