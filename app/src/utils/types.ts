export interface QR {
  id: number;
  qr_data: string;
  token: string;
  label: string;
  qr_color: string | null;
  center_text: string | null;
  created_at: string;
}
