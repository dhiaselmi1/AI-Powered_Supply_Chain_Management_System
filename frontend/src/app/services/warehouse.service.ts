import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface WarehouseGeoJSON {
  type: 'FeatureCollection';
  features: WarehouseFeature[];
  meta: { total_warehouses: number; warehouses_with_alerts: number };
}

export interface WarehouseFeature {
  type: 'Feature';
  geometry: { type: 'Point'; coordinates: [number, number] };
  properties: WarehouseProperties;
}

export interface WarehouseProperties {
  id: number;
  name: string;
  location: string;
  capacity: number;
  current_stock_count: number;
  occupancy_rate: number;
  total_skus: number;
  critical_items: number;
  out_of_stock: number;
  marker_color: 'green' | 'orange' | 'red';
}

export interface WarehouseOverview {
  id: number;
  name: string;
  location: string;
  occupancy_rate: number;
  current_stock_count: number;
  capacity: number;
  critical_items: number;
  out_of_stock: number;
  latitude: number | null;
  longitude: number | null;
}

export interface WarehouseKpis {
  warehouse_id: number;
  warehouse_name: string;
  location: string;
  latitude: number | null;
  longitude: number | null;
  capacity: number;
  occupancy_rate: number;
  current_stock_count: number;
  total_stock_value: number;
  total_skus: number;
  critical_items: number;
  out_of_stock: number;
  ok_items: number;
  movements_7d: number;
  top_critical: {
    sku: string;
    name: string;
    quantity: number;
    reorder_point: number;
    status: string;
  }[];
}

@Injectable({ providedIn: 'root' })
export class WarehouseService {
  private base = environment.apiUrl;

  constructor(private http: HttpClient) {}

  getGeoJSON(): Observable<WarehouseGeoJSON> {
    return this.http.get<WarehouseGeoJSON>(`${this.base}/stocks/warehouses/geojson/`);
  }

  getMapOverview(): Observable<WarehouseOverview[]> {
    return this.http.get<WarehouseOverview[]>(`${this.base}/stocks/warehouses/map_overview/`);
  }

  getKpis(id: number): Observable<WarehouseKpis> {
    return this.http.get<WarehouseKpis>(`${this.base}/stocks/warehouses/${id}/kpis/`);
  }

  getStocks(id: number): Observable<{ results: any[] }> {
    return this.http.get<{ results: any[] }>(`${this.base}/stocks/warehouses/${id}/stocks/`);
  }
}
