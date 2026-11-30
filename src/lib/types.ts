export type VehicleType = 'car' | 'motorcycle';
export type BookingStatus = 'pending' | 'confirmed' | 'assigned' | 'on_the_way' | 'in_progress' | 'completed' | 'cancelled';

export interface Service {
  id: string; name: string; slug: string; description: string; price: number; duration_minutes: number;
  features: string[]; vehicle_types: VehicleType[]; image_url: string | null; active: boolean; sort_order: number;
}
export interface Addon { id: string; name: string; description: string; price: number; duration_minutes: number; vehicle_types: VehicleType[]; active: boolean }
export interface Area { id: string; name: string; city: string; active: boolean }
export interface Slot { slot_id: string; start_time: string; end_time: string; capacity: number; booked: number; remaining: number; available: boolean }
export interface Plan {
  id: string; name: string; description: string; price: number; wash_count: number; validity_days: number;
  vehicle_types: VehicleType[]; service_id: string; features: string[]; priority_booking: boolean; active: boolean;
}
export interface PublicSettings {
  cod_enabled?: boolean; support_phone?: string; support_email?: string; whatsapp_number?: string; business_address?: string;
  booking_window_days?: number; cancel_cutoff_hours?: number; hero_image_url?: string; business_hours_text?: string; facebook_url?: string;
}
export interface Review { id: string; rating: number; comment: string; first_name: string; created_at: string }
