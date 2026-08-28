# Printing

Printers are configuration records for `CASHIER`, `KITCHEN`, and `CAFE`; products store
a preparation destination. Windows spooler names, TCP host/port, or USB adapter details
are adapter configuration, never hardcoded.

```mermaid
sequenceDiagram
  participant POS
  participant Sale as OrderService transaction
  participant DB
  participant Worker as Print worker
  participant Printer
  POS->>Sale: completeSale(operationId, cart, cash)
  Sale->>DB: order + ledgers + routed PENDING jobs
  DB-->>Sale: COMMIT
  Sale-->>POS: paid receipt DTO
  Worker->>DB: atomically claim eligible job
  Worker->>Printer: render immutable payload and send
  alt acknowledged
    Worker->>DB: mark PRINTED
  else failure/timeout
    Worker->>DB: mark FAILED, error, next retry
  end
```

Workers claim jobs using a lease and recover stale `PRINTING` jobs after a crash.
Retries use capped exponential backoff. Automatic dispatch never recreates a printed
job. A manual reprint opens the immutable original receipt in the on-screen preview,
where the operator can use the system print dialog; opening the preview is audited.
After the configured attempt ceiling a job remains `FAILED` and visible until an
authorized retry or cancellation. Sale validity never depends on printer availability.

Tickets are ESC/POS-safe plain layouts with large quantities and order numbers. Customer
receipts include the full monetary snapshot; station tickets contain only routed items.

The V1 worker supports Windows spooler device names and raw TCP ESC/POS printers
(default port 9100). Test print bypasses the sale flow but still requires printer-admin
permission. Customer reprints use the original stored payload and never mutate the
original print job.
