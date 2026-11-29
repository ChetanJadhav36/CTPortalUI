import { Routes } from '@angular/router';

export const TAILORING_ROUTES: Routes = [
    {
    path: 'customer-orders',
    loadComponent: () => import('./customer-orders/customer-orders.component').then(m => m.CustomerOrdersComponent),
    data: {
      title: 'Customer Orders'
    }
  },
    {
    path: 'measurement/add',
    loadComponent: () => import('./measurement/measurement.component').then(m => m.MeasurementComponent),
    data: {
      title: 'Measurements'
    }
  },
  {    
    path: 'measurement/edit/:id',
    loadComponent: () => import('./measurement/measurement.component').then(m => m.MeasurementComponent),
    data: {
      title: 'Measurements Edit'
    }
  }, 
  {
    path: 'billing-payment/:id',
    loadComponent: () => import('./billing-payment/billing-payment.component').then(m => m.BillingPaymentComponent),
    data: {
      title: 'Billing and Payment'
    }
  },    
];