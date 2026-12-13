import React from 'react';
import {paymentInvoiceNumber,invoiceNumber,eInvoiceKey,displayedInvoiceNo,eInvoicePDFURL} from '../core/hub-invoice.mjs';
export default function InvoiceEvidence({payment={}}:any){
 const no=paymentInvoiceNumber(payment)??invoiceNumber(payment.invoiceNumber)??invoiceNumber(payment.vat);
 const key=payment.eInvoiceKey??eInvoiceKey(payment.invoiceRef??payment.vat);
 const day=payment.invoice?.date??payment.invoiceDate,value=payment.invoice?.amount??payment.invoiceAmount;
 const conflicts=payment.invoiceConflicts??payment.invoice?.conflicts??[];
 // The invoice number itself opens the Hub E-Invoice PDF; the long FKey stays
 // in the link's tooltip and data attribute instead of a separate line.
 const url=key?eInvoicePDFURL(key):null;
 return <span className="invoice-evidence"><strong>{url?<a className="invoice-pdf" href={url} target="_blank" rel="noopener noreferrer" title={`Xem hóa đơn PDF trên Hub · E-Invoice ${key}`} data-e-invoice={key}>{no??'Xem hóa đơn PDF'}</a>:no??displayedInvoiceNo(payment.vat??payment.invoiceRef)}</strong>
  {url&&!no&&<small>Chưa đọc số hóa đơn</small>}
  {day&&<small>Ngày hóa đơn: {String(day).split('-').reverse().join('/')}</small>}
  {typeof value==='number'&&<small>Tiền hóa đơn: {value.toLocaleString('vi-VN')} đ</small>}
  {conflicts.length>0&&<small className="moving-warning">CHECK · hóa đơn khác số / ngày / tiền từ nguồn đối chiếu</small>}
 </span>;
}
