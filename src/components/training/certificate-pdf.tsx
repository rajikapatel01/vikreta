"use client";

import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  pdf,
} from "@react-pdf/renderer";

const styles = StyleSheet.create({
  page: {
    flexDirection: "column",
    backgroundColor: "#FFFFFF",
    padding: 40,
    fontFamily: "Helvetica",
  },
  border: {
    border: "3pt solid #075E54",
    borderRadius: 8,
    padding: 40,
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  innerBorder: {
    border: "1pt solid #25D366",
    borderRadius: 4,
    padding: 30,
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
  },
  title: {
    fontSize: 28,
    fontFamily: "Helvetica-Bold",
    color: "#075E54",
    marginBottom: 8,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 14,
    color: "#666666",
    marginBottom: 30,
    textAlign: "center",
  },
  certText: {
    fontSize: 12,
    color: "#444444",
    marginBottom: 8,
    textAlign: "center",
  },
  dealerName: {
    fontSize: 24,
    fontFamily: "Helvetica-Bold",
    color: "#1a1a1a",
    marginBottom: 16,
    textAlign: "center",
  },
  product: {
    fontSize: 16,
    fontFamily: "Helvetica-Bold",
    color: "#075E54",
    marginBottom: 8,
    textAlign: "center",
  },
  scoreContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 20,
    marginBottom: 20,
    gap: 30,
  },
  scoreBox: {
    alignItems: "center",
    padding: 12,
    borderRadius: 4,
    backgroundColor: "#f0fdf4",
  },
  scoreValue: {
    fontSize: 28,
    fontFamily: "Helvetica-Bold",
    color: "#22c55e",
  },
  scoreLabel: {
    fontSize: 10,
    color: "#666666",
    marginTop: 4,
  },
  divider: {
    width: "60%",
    height: 1,
    backgroundColor: "#e5e7eb",
    marginVertical: 16,
  },
  certNumber: {
    fontSize: 9,
    color: "#999999",
    marginTop: 20,
    textAlign: "center",
  },
  date: {
    fontSize: 10,
    color: "#666666",
    textAlign: "center",
    marginTop: 4,
  },
  companyName: {
    fontSize: 14,
    fontFamily: "Helvetica-Bold",
    color: "#075E54",
    marginTop: 20,
    textAlign: "center",
  },
  footer: {
    fontSize: 8,
    color: "#bbbbbb",
    textAlign: "center",
    marginTop: 16,
  },
});

interface CertificateData {
  dealerName: string;
  productName: string;
  companyName: string;
  score: number;
  certificateNumber: string;
  issuedAt: string;
  validUntil?: string;
}

function CertificateDocument({ data }: { data: CertificateData }) {
  const issuedDate = new Date(data.issuedAt).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <Document>
      <Page size="A4" orientation="landscape" style={styles.page}>
        <View style={styles.border}>
          <View style={styles.innerBorder}>
            <Text style={styles.title}>Certificate of Completion</Text>
            <Text style={styles.subtitle}>Vikreta AI Training Platform</Text>

            <View style={styles.divider} />

            <Text style={styles.certText}>This is to certify that</Text>
            <Text style={styles.dealerName}>{data.dealerName}</Text>

            <Text style={styles.certText}>
              has successfully completed the product training for
            </Text>
            <Text style={styles.product}>{data.productName}</Text>

            <View style={styles.scoreContainer}>
              <View style={styles.scoreBox}>
                <Text style={styles.scoreValue}>{data.score}%</Text>
                <Text style={styles.scoreLabel}>Final Score</Text>
              </View>
            </View>

            <View style={styles.divider} />

            <Text style={styles.companyName}>{data.companyName}</Text>
            <Text style={styles.date}>Issued on {issuedDate}</Text>
            <Text style={styles.certNumber}>
              Certificate No: {data.certificateNumber}
            </Text>

            <Text style={styles.footer}>
              Powered by Vikreta - AI Voice Training Platform
            </Text>
          </View>
        </View>
      </Page>
    </Document>
  );
}

export async function generateCertificatePdf(
  data: CertificateData
): Promise<Blob> {
  const doc = <CertificateDocument data={data} />;
  const blob = await pdf(doc).toBlob();
  return blob;
}

export function downloadCertificate(data: CertificateData) {
  generateCertificatePdf(data).then((blob) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Vikreta-Certificate-${data.certificateNumber}.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  });
}
