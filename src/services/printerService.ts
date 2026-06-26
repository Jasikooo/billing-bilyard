export const printReceipt = async (data: any) => {
  // Now using extension for printing, so printerService.ts just forwards the request
  import("./extensionHelper").then(({ printReceipt }) => {
    printReceipt(data);
  });
};
