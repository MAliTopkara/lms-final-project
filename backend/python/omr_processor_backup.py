#!/usr/bin/env python3
"""
OMR (Optical Mark Recognition) Processor
Uses OpenCV for form detection and bubble reading
"""

import cv2
import numpy as np
import json
import sys
import os
from typing import Dict, List, Tuple, Optional
import base64
from io import BytesIO
from PIL import Image


class OMRProcessor:
    """Main OMR processing class with OpenCV"""
    
    def __init__(self, config: Optional[Dict] = None):
        self.config = config or {
            'question_count': 20,
            'options_per_question': 4,
            'options': ['A', 'B', 'C', 'D'],
            'bubble_threshold': 0.6,  # Fill ratio threshold
            'min_contour_area': 100,
            'form_aspect_ratio': (1, 1.4),  # A4 ratio
        }
    
    def process_image(self, image_path: str) -> Dict:
        """
        Process an OMR form image and extract answers
        
        Args:
            image_path: Path to the image file
            
        Returns:
            Dict with processing results
        """
        try:
            # Load image
            image = cv2.imread(image_path)
            if image is None:
                return self._error_result("Could not load image")
            
            original = image.copy()
            
            # Step 1: Preprocessing
            gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
            blurred = cv2.GaussianBlur(gray, (5, 5), 0)
            
            # Step 2: Edge detection
            edges = cv2.Canny(blurred, 50, 150)
            
            # Step 3: Find form contour
            form_contour, corners = self._detect_form(edges, image.shape)
            
            if form_contour is None:
                return self._error_result("Could not detect form boundaries")
            
            # Step 4: Perspective correction
            warped = self._apply_perspective_transform(gray, corners)
            
            if warped is None:
                return self._error_result("Could not apply perspective correction")
            
            # Step 5: Threshold for bubble detection
            thresh = cv2.adaptiveThreshold(
                warped, 255, 
                cv2.ADAPTIVE_THRESH_GAUSSIAN_C, 
                cv2.THRESH_BINARY_INV, 11, 2
            )
            
            # Step 6: Detect and read bubbles
            bubbles = self._detect_bubbles(thresh, warped)
            
            # Calculate statistics
            answered = [b for b in bubbles if b['selectedOption'] is not None]
            
            return {
                'success': True,
                'formDetected': True,
                'corners': {
                    'topLeft': {'x': int(corners[0][0]), 'y': int(corners[0][1])},
                    'topRight': {'x': int(corners[1][0]), 'y': int(corners[1][1])},
                    'bottomRight': {'x': int(corners[2][0]), 'y': int(corners[2][1])},
                    'bottomLeft': {'x': int(corners[3][0]), 'y': int(corners[3][1])},
                },
                'bubbles': bubbles,
                'totalQuestions': self.config['question_count'],
                'answeredQuestions': len(answered),
                'emptyQuestions': self.config['question_count'] - len(answered),
            }
            
        except Exception as e:
            return self._error_result(str(e))
    
    def _detect_form(self, edges: np.ndarray, image_shape: Tuple) -> Tuple[Optional[np.ndarray], Optional[np.ndarray]]:
        """Detect the form contour and corners"""
        
        # Find contours
        contours, _ = cv2.findContours(edges, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        
        if not contours:
            return None, None
        
        # Sort by area (largest first)
        contours = sorted(contours, key=cv2.contourArea, reverse=True)
        
        # Find the largest rectangular contour
        for contour in contours[:5]:
            peri = cv2.arcLength(contour, True)
            approx = cv2.approxPolyDP(contour, 0.02 * peri, True)
            
            # Check if it's a quadrilateral
            if len(approx) == 4:
                # Verify it's large enough (at least 20% of image area)
                area = cv2.contourArea(approx)
                image_area = image_shape[0] * image_shape[1]
                
                if area > image_area * 0.2:
                    corners = self._order_corners(approx.reshape(4, 2))
                    return approx, corners
        
        # If no form found, use image boundaries with margin
        h, w = image_shape[:2]
        margin = 0.05
        corners = np.array([
            [w * margin, h * margin],
            [w * (1 - margin), h * margin],
            [w * (1 - margin), h * (1 - margin)],
            [w * margin, h * (1 - margin)]
        ], dtype=np.float32)
        
        return None, corners
    
    def _order_corners(self, pts: np.ndarray) -> np.ndarray:
        """Order corners: top-left, top-right, bottom-right, bottom-left"""
        rect = np.zeros((4, 2), dtype=np.float32)
        
        # Sum of coordinates: top-left has smallest, bottom-right has largest
        s = pts.sum(axis=1)
        rect[0] = pts[np.argmin(s)]  # Top-left
        rect[2] = pts[np.argmax(s)]  # Bottom-right
        
        # Difference: top-right has smallest, bottom-left has largest
        diff = np.diff(pts, axis=1)
        rect[1] = pts[np.argmin(diff)]  # Top-right
        rect[3] = pts[np.argmax(diff)]  # Bottom-left
        
        return rect
    
    def _apply_perspective_transform(self, gray: np.ndarray, corners: np.ndarray) -> Optional[np.ndarray]:
        """Apply perspective transformation to get a top-down view"""
        
        try:
            # Calculate width and height of the target rectangle
            width_top = np.linalg.norm(corners[1] - corners[0])
            width_bottom = np.linalg.norm(corners[2] - corners[3])
            max_width = int(max(width_top, width_bottom))
            
            height_left = np.linalg.norm(corners[3] - corners[0])
            height_right = np.linalg.norm(corners[2] - corners[1])
            max_height = int(max(height_left, height_right))
            
            # Destination points
            dst = np.array([
                [0, 0],
                [max_width - 1, 0],
                [max_width - 1, max_height - 1],
                [0, max_height - 1]
            ], dtype=np.float32)
            
            # Compute perspective transform matrix and apply
            M = cv2.getPerspectiveTransform(corners, dst)
            warped = cv2.warpPerspective(gray, M, (max_width, max_height))
            
            return warped
            
        except Exception:
            return None
    
    def _detect_bubbles(self, thresh: np.ndarray, warped: np.ndarray) -> List[Dict]:
        """Detect and read bubble marks"""
        
        bubbles = []
        h, w = thresh.shape
        
        # Calculate bubble grid positions
        # Assume bubbles are in a grid layout
        question_count = self.config['question_count']
        options_count = self.config['options_per_question']
        
        # Grid layout parameters (these should match the actual form layout)
        # Adjust based on your specific form design
        margin_top = 0.15     # 15% from top
        margin_left = 0.15    # 15% from left
        margin_right = 0.15   # 15% from right
        margin_bottom = 0.10  # 10% from bottom
        
        # Usable area
        start_x = int(w * margin_left)
        end_x = int(w * (1 - margin_right))
        start_y = int(h * margin_top)
        end_y = int(h * (1 - margin_bottom))
        
        usable_width = end_x - start_x
        usable_height = end_y - start_y
        
        # Calculate spacing
        row_height = usable_height / question_count
        col_width = usable_width / (options_count + 1)  # +1 for question number column
        
        # Bubble dimensions
        bubble_radius = int(min(row_height, col_width) * 0.3)
        
        for q in range(question_count):
            question_options = []
            max_fill_ratio = 0
            selected_option = None
            
            for o in range(options_count):
                # Calculate bubble center
                cx = int(start_x + col_width * (o + 1.5))  # +1.5 to skip question number column
                cy = int(start_y + row_height * (q + 0.5))
                
                # Extract bubble region
                x1 = max(0, cx - bubble_radius)
                y1 = max(0, cy - bubble_radius)
                x2 = min(w, cx + bubble_radius)
                y2 = min(h, cy + bubble_radius)
                
                if x2 <= x1 or y2 <= y1:
                    continue
                
                bubble_region = thresh[y1:y2, x1:x2]
                
                # Calculate fill ratio
                total_pixels = bubble_region.size
                white_pixels = cv2.countNonZero(bubble_region)
                fill_ratio = white_pixels / total_pixels if total_pixels > 0 else 0
                
                # Determine if filled
                is_filled = fill_ratio > self.config['bubble_threshold']
                
                option_data = {
                    'option': self.config['options'][o],
                    'filled': is_filled,
                    'confidence': round(fill_ratio, 3),
                    'position': {'x': cx, 'y': cy}
                }
                question_options.append(option_data)
                
                # Track the most filled bubble
                if is_filled and fill_ratio > max_fill_ratio:
                    max_fill_ratio = fill_ratio
                    selected_option = self.config['options'][o]
            
            bubbles.append({
                'questionNumber': q + 1,
                'options': question_options,
                'selectedOption': selected_option
            })
        
        return bubbles
    
    def _error_result(self, message: str) -> Dict:
        """Generate error result"""
        return {
            'success': False,
            'formDetected': False,
            'corners': None,
            'bubbles': [],
            'totalQuestions': 0,
            'answeredQuestions': 0,
            'emptyQuestions': 0,
            'errorMessage': message
        }


def process_base64_image(base64_string: str, config: Optional[Dict] = None) -> Dict:
    """Process a base64 encoded image"""
    try:
        # Decode base64
        image_data = base64.b64decode(base64_string)
        
        # Convert to numpy array
        nparr = np.frombuffer(image_data, np.uint8)
        image = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        
        if image is None:
            return {'success': False, 'errorMessage': 'Could not decode image'}
        
        # Save to temp file
        temp_path = '/tmp/omr_temp.jpg'
        cv2.imwrite(temp_path, image)
        
        # Process
        processor = OMRProcessor(config)
        result = processor.process_image(temp_path)
        
        # Cleanup
        if os.path.exists(temp_path):
            os.remove(temp_path)
        
        return result
        
    except Exception as e:
        return {'success': False, 'errorMessage': str(e)}


def main():
    """Main entry point for CLI usage"""
    if len(sys.argv) < 2:
        print(json.dumps({
            'success': False,
            'errorMessage': 'Usage: python omr_processor.py <image_path> [config_json]'
        }))
        sys.exit(1)
    
    image_path = sys.argv[1]
    
    # Optional config
    config = None
    if len(sys.argv) > 2:
        try:
            config = json.loads(sys.argv[2])
        except json.JSONDecodeError:
            pass
    
    processor = OMRProcessor(config)
    result = processor.process_image(image_path)
    
    print(json.dumps(result, indent=2))


if __name__ == '__main__':
    main()
