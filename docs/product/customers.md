# Customers: list and page

No database change. One application already holds one site, one electricity connection and one system size, so the page
shows it as the installation. A separate installations table would only be needed if one site had to carry several
applications, and would mean moving site fields, rewriting the application functions and every view that reads them.

**List.** Search by name, mobile or email. Filters: active application, needs attention, no application, town and
responsible person. Sorts by name or date added. A filter narrows the customers; each row still counts all their
applications. The phone number starts a call.

**Page.** Summary (what needs attention, installations, messages, contact), documents, open tasks, history and edit. A tab
with nothing in it is not shown. "Installed on site" is the date staff recorded for that stage. It disappears if the case
is moved back.

**Possible duplicates.** Same mobile number, email or full name, ignoring capitals. Staff are asked before saving, and the
page lists them. Nothing is merged. Editing asks only about the value that changed.

**Access.** Office roles only. Row-level security hides customers of other companies and all customers from technicians.

**Not included.** Merging two customers, changing a customer's history, a separate customer address, and changes to
contact details in the history.
