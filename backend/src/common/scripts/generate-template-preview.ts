import * as Handlebars from 'handlebars';
import * as fs from 'fs';
import * as path from 'path';

// Register Handlebars helpers
function registerHelpers() {
  // Date formatting helper
  Handlebars.registerHelper(
    'formatDate',
    function (date: Date | string, format: string) {
      if (!date) return '';

      const dateObj = typeof date === 'string' ? new Date(date) : date;
      if (isNaN(dateObj.getTime())) return '';

      switch (format) {
        case 'EEEE, MMMM do, yyyy':
          return dateObj.toLocaleDateString('en-US', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          });
        case 'h:mm a':
          return dateObj.toLocaleTimeString('en-US', {
            hour: 'numeric',
            minute: '2-digit',
            hour12: true,
          });
        default:
          return dateObj.toLocaleDateString();
      }
    },
  );

  // Equality helper
  Handlebars.registerHelper('eq', function (a: any, b: any) {
    return a === b;
  });

  // Or helper
  Handlebars.registerHelper('or', function (...args: any[]) {
    const values = args.slice(0, -1);
    return values.some((value) => !!value);
  });

  // Unless helper
  Handlebars.registerHelper(
    'unless',
    function (conditional: any, options: any) {
      if (!conditional) {
        return options.fn(this);
      } else {
        return options.inverse(this);
      }
    },
  );
}

// Sample data for different booking statuses
const sampleDataApproved = {
  booking: {
    id: 'booking-123',
    reference: 'REF-2024-001',
    status: 'approved',
    startTime: new Date('2024-01-15T14:00:00Z'),
    endTime: new Date('2024-01-15T15:00:00Z'),
    timezone: 'America/New_York',
    notes: 'Please arrive 10 minutes early for check-in.',
  },
  customer: {
    name: 'John Doe',
    email: 'john.doe@example.com',
    phone: '+1 (555) 123-4567',
  },
  business: {
    name: 'Elite Wellness Spa',
    address: '456 Oak Avenue, New York, NY 10001',
    phone: '+1 (555) 987-6543',
    email: 'contact@elitewellness.com',
    website: 'https://elitewellness.com',
  },
  service: {
    name: 'Deep Tissue Massage',
    duration: 60,
    price: 120,
  },
  links: {
    reschedule: 'https://mybooku.com/reschedule/booking-123',
    cancel: 'https://mybooku.com/cancel/booking-123',
    calendar: 'https://mybooku.com/calendar/booking-123.ics',
    unsubscribe: 'https://mybooku.com/unsubscribe?email=john.doe@example.com',
    businessProfile: 'https://mybooku.com/business/elite-wellness-spa',
  },
};

const sampleDataPending = {
  ...sampleDataApproved,
  booking: {
    ...sampleDataApproved.booking,
    status: 'pending',
  },
  links: {
    ...sampleDataApproved.links,
    modify: 'https://bookapp.com/modify/booking-123',
  },
};

const sampleDataCancelled = {
  ...sampleDataApproved,
  booking: {
    ...sampleDataApproved.booking,
    status: 'cancelled',
    cancellationReason:
      'Customer requested cancellation due to scheduling conflict.',
  },
};

async function generatePreview() {
  try {
    // Register helpers
    registerHelpers();

    // Read the template file
    const templatePath = path.join(
      __dirname,
      '..',
      'templates',
      'email',
      'booking-details.hbs',
    );
    const templateContent = await fs.promises.readFile(templatePath, 'utf8');

    // Compile the template
    const template = Handlebars.compile(templateContent);

    // Generate previews for different statuses
    const previews = [
      { name: 'approved', data: sampleDataApproved },
      { name: 'pending', data: sampleDataPending },
      { name: 'cancelled', data: sampleDataCancelled },
    ];

    for (const preview of previews) {
      const html = template(preview.data);
      const outputPath = path.join(
        __dirname,
        '..',
        '..',
        '..',
        '..',
        `booking-${preview.name}-preview.html`,
      );

      await fs.promises.writeFile(outputPath, html);
      console.log(`✅ Generated preview: ${outputPath}`);
    }

    // Generate a combined preview with all statuses
    const combinedHtml = `
<!DOCTYPE html>
<html>
<head>
    <title>Booking Email Templates Preview</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 20px; background: #f5f5f5; }
        .preview-container { margin-bottom: 40px; }
        .preview-header {
            background: #333;
            color: white;
            padding: 15px;
            margin-bottom: 0;
            font-size: 18px;
            font-weight: bold;
        }
        .preview-content {
            background: white;
            border: 1px solid #ddd;
            margin-top: 0;
        }
        iframe {
            width: 100%;
            height: 800px;
            border: none;
        }
        .navigation {
            background: #667eea;
            color: white;
            padding: 20px;
            text-align: center;
            margin-bottom: 30px;
            border-radius: 8px;
        }
        .nav-button {
            display: inline-block;
            margin: 0 10px;
            padding: 10px 20px;
            background: rgba(255,255,255,0.2);
            color: white;
            text-decoration: none;
            border-radius: 5px;
            transition: background 0.3s;
        }
        .nav-button:hover {
            background: rgba(255,255,255,0.3);
        }
    </style>
</head>
<body>
    <div class="navigation">
        <h1>📧 MyBooku Email Templates Preview</h1>
        <p>Preview of the simplified Handlebars email templates for different booking statuses</p>
        <a href="#approved" class="nav-button">✅ Approved</a>
        <a href="#pending" class="nav-button">⏳ Pending</a>
        <a href="#cancelled" class="nav-button">❌ Cancelled</a>
    </div>

    <div id="approved" class="preview-container">
        <div class="preview-header">✅ Approved Booking Email</div>
        <div class="preview-content">
            ${template(sampleDataApproved)}
        </div>
    </div>

    <div id="pending" class="preview-container">
        <div class="preview-header">⏳ Pending Booking Email</div>
        <div class="preview-content">
            ${template(sampleDataPending)}
        </div>
    </div>

    <div id="cancelled" class="preview-container">
        <div class="preview-header">❌ Cancelled Booking Email</div>
        <div class="preview-content">
            ${template(sampleDataCancelled)}
        </div>
    </div>

    <div style="text-align: center; margin: 40px 0; color: #666;">
        <p>Generated on ${new Date().toLocaleString()}</p>
        <p>Powered by MyBooku Email Template System</p>
    </div>
</body>
</html>`;

    const combinedPath = path.join(
      __dirname,
      '..',
      '..',
      '..',
      '..',
      'booking-templates-preview.html',
    );
    await fs.promises.writeFile(combinedPath, combinedHtml);
    console.log(`🎉 Generated combined preview: ${combinedPath}`);

    console.log('\n📖 Preview files generated successfully!');
    console.log('You can now open these files in your browser:');
    console.log(`- Combined preview: ${combinedPath}`);
    console.log(`- Individual previews in the backend folder`);
  } catch (error) {
    console.error('❌ Error generating preview:', error);
  }
}

// Run the preview generation
if (require.main === module) {
  generatePreview();
}

export { generatePreview };
